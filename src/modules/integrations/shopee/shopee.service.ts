import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as crypto from 'crypto';
import { CreateOfferUseCase } from '../../offers/application/use-cases/create-offer.use-case';
import { OfferStore } from '../../offers/domain/offer-store.enum';
import { OfferStatus } from '../../offers/domain/offer-status.enum';
import { SearchShopeeDto } from './dto/search-shopee.dto';
import type {
  IGenerateShortLinkData,
  IProductOfferV2Data,
  IShopeeGraphQLResponse,
  IShopeeOfferV2Data,
} from './shopee-api.types';
import {
  findMissingEnv,
  IntegrationDisabledError,
} from '../../../shared/integrations/integration-disabled.error';

const SHOPEE_ENV = ['SHOPEE_APP_ID', 'SHOPEE_SECRET'] as const;

export interface SyncResult {
  imported: number;
  failed: number;
  errors: string[];
}

export interface SearchProductNode {
  itemId: string;
  productName: string;
  productLink: string;
  offerLink: string;
  imageUrl: string;
  priceMin: number;
  priceMax: number;
  priceDiscountRate: number;
  sales: number;
  ratingStar: number;
  commissionRate: number;
  sellerCommissionRate: number;
  shopeeCommissionRate: number;
  commission: number;
  shopId: string;
  shopName: string;
  shopType: number;
  periodStartTime: number;
  periodEndTime: number;
}

export interface SearchProductsResult {
  data: SearchProductNode[];
  pageInfo: {
    page: number;
    limit: number;
    hasNextPage: boolean;
  };
}

@Injectable()
export class ShopeeService {
  private readonly logger = new Logger(ShopeeService.name);
  private readonly appId: string;
  private readonly secret: string;
  private readonly missingEnv: string[];
  private readonly apiUrl = 'https://open-api.affiliate.shopee.com.my/graphql';

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly createOfferUseCase: CreateOfferUseCase,
  ) {
    this.appId = this.configService.get<string>('SHOPEE_APP_ID', '');
    this.secret = this.configService.get<string>('SHOPEE_SECRET', '');
    this.missingEnv = findMissingEnv(this.configService, SHOPEE_ENV);
    if (this.missingEnv.length > 0) {
      this.logger.warn(
        `Shopee Afiliados desligado (modo demo): defina ${this.missingEnv.join(', ')} para o garimpo e a sincronização`,
      );
    }
  }

  private assertEnabled(): void {
    if (this.missingEnv.length > 0) {
      throw new IntegrationDisabledError('Shopee Afiliados', this.missingEnv);
    }
  }

  private buildAuth(payload: string): Record<string, string> {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const toSign = `${this.appId}${timestamp}${payload}${this.secret}`;
    const signature = crypto.createHash('sha256').update(toSign).digest('hex');

    return {
      Authorization: `SHA256 Credential=${this.appId}, Timestamp=${timestamp}, Signature=${signature}`,
      'Content-Type': 'application/json',
    };
  }

  private async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private throwIfGraphQLErrors(
    responseData: IShopeeGraphQLResponse<unknown> | undefined,
    context: string,
  ): void {
    const first = responseData?.errors?.[0];
    if (first) {
      const code = first?.extensions?.code ?? first?.code ?? 'UNKNOWN';
      const message = first?.message ?? 'GraphQL error';
      throw new Error(`Shopee API Error [${code}] (${context}): ${message}`);
    }
  }

  async syncOffers(keyword?: string, limit = 10): Promise<SyncResult> {
    this.assertEnabled();
    const batchId = crypto.randomUUID();
    const query = `
      query shopeeOfferV2($input: OfferV2Input!) {
        shopeeOfferV2(input: $input) {
          nodes {
            itemId
            itemName
            priceMax
            priceMin
            offerLink
            productLink
            shopName
          }
        }
      }
    `;

    const variables = {
      input: {
        keyword: keyword ?? '',
        limit,
      },
    };

    const payload = JSON.stringify({ query, variables });
    const headers = this.buildAuth(payload);

    let imported = 0;
    let failed = 0;
    const errors: string[] = [];

    try {
      const response = await firstValueFrom(
        this.httpService.post<IShopeeGraphQLResponse<IShopeeOfferV2Data>>(
          this.apiUrl,
          { query, variables },
          { headers },
        ),
      );

      this.throwIfGraphQLErrors(response.data, 'syncOffers');
      const nodes = response.data?.data?.shopeeOfferV2?.nodes ?? [];

      for (const node of nodes) {
        try {
          await this.delay(200);

          // Generate short link
          const shortLinkMutation = `
            mutation generateShortLink($input: GenerateShortLinkInput!) {
              generateShortLink(input: $input) {
                shortLink
              }
            }
          `;
          const shortLinkVariables = {
            input: {
              originUrl: node.offerLink,
              subId: 'zeh-ofertas-hub',
            },
          };
          const slPayload = JSON.stringify({
            query: shortLinkMutation,
            variables: shortLinkVariables,
          });
          const slHeaders = this.buildAuth(slPayload);

          let finalLink = node.offerLink;
          try {
            const slResponse = await firstValueFrom(
              this.httpService.post<
                IShopeeGraphQLResponse<IGenerateShortLinkData>
              >(
                this.apiUrl,
                { query: shortLinkMutation, variables: shortLinkVariables },
                { headers: slHeaders },
              ),
            );
            finalLink =
              slResponse.data?.data?.generateShortLink?.shortLink ??
              node.offerLink;
          } catch {
            // fallback to original link
          }

          await this.createOfferUseCase.execute({
            title: node.itemName,
            discountedPrice: 0,
            originalPrice: 0,
            link: finalLink,
            imageUrl: undefined,
            store: OfferStore.SHOPEE,
            status: OfferStatus.ACTIVE,
            importBatch: batchId,
          });

          imported++;
        } catch (err) {
          failed++;
          errors.push(
            err instanceof Error
              ? err.message
              : `Failed to import item ${node.itemId}`,
          );
        }
      }
    } catch (err) {
      this.logger.error('Shopee sync failed', err);
      errors.push(err instanceof Error ? err.message : 'Shopee API error');
      failed++;
    }

    return { imported, failed, errors };
  }

  async syncProducts(keyword?: string, limit = 10): Promise<SyncResult> {
    this.assertEnabled();
    const batchId = crypto.randomUUID();
    const query = `
      query productOfferV2($input: ProductOfferV2Input!) {
        productOfferV2(input: $input) {
          nodes {
            itemId
            itemName
            priceMax
            priceMin
            offerLink
            shopName
          }
        }
      }
    `;

    const variables = {
      input: {
        keyword: keyword ?? '',
        limit,
      },
    };

    const payload = JSON.stringify({ query, variables });
    const headers = this.buildAuth(payload);

    let imported = 0;
    let failed = 0;
    const errors: string[] = [];

    try {
      const response = await firstValueFrom(
        this.httpService.post<IShopeeGraphQLResponse<IProductOfferV2Data>>(
          this.apiUrl,
          { query, variables },
          { headers },
        ),
      );

      this.throwIfGraphQLErrors(response.data, 'syncProducts');
      const nodes = response.data?.data?.productOfferV2?.nodes ?? [];

      for (const node of nodes) {
        try {
          await this.delay(200);

          // O nome vem em itemName (algumas versões da API usam productName)
          const title = node.itemName ?? node.productName;
          if (!title) {
            throw new Error(`Item ${node.itemId} sem nome`);
          }

          // priceMin is in cents
          const discountedPrice = node.priceMin ? node.priceMin / 100 : 0;
          const originalPrice = node.priceMax
            ? node.priceMax / 100
            : discountedPrice;

          await this.createOfferUseCase.execute({
            title,
            discountedPrice,
            originalPrice,
            link: node.offerLink,
            imageUrl: undefined,
            store: OfferStore.SHOPEE,
            status: OfferStatus.ACTIVE,
            importBatch: batchId,
          });

          imported++;
        } catch (err) {
          failed++;
          errors.push(
            err instanceof Error
              ? err.message
              : `Failed to import item ${node.itemId}`,
          );
        }
      }
    } catch (err) {
      this.logger.error('Shopee sync-products failed', err);
      errors.push(err instanceof Error ? err.message : 'Shopee API error');
      failed++;
    }

    return { imported, failed, errors };
  }

  async searchProducts(dto: SearchShopeeDto): Promise<SearchProductsResult> {
    this.assertEnabled();
    const keyword = dto.keyword ?? '';
    const limit = dto.limit ?? 20;
    const page = dto.page ?? 1;
    const sortType = dto.sortType ?? 1;

    const query = `
      query productOfferV2($input: ProductOfferV2Input!) {
        productOfferV2(input: $input) {
          nodes {
            itemId itemName productLink offerLink imageUrl
            priceMin priceMax priceDiscountRate sales ratingStar
            commissionRate sellerCommissionRate shopeeCommissionRate commission
            shopId shopName shopType
            periodStartTime periodEndTime
          }
          pageInfo { page limit hasNextPage }
        }
      }
    `;

    const variables = {
      input: { keyword, sortType, page, limit },
    };

    const payload = JSON.stringify({ query, variables });
    const headers = this.buildAuth(payload);

    const response = await firstValueFrom(
      this.httpService.post<IShopeeGraphQLResponse<IProductOfferV2Data>>(
        this.apiUrl,
        { query, variables },
        { headers },
      ),
    );

    this.throwIfGraphQLErrors(response.data, 'searchProducts');

    const result = response.data?.data?.productOfferV2;

    // Normaliza itemName → productName para manter contrato da interface
    const nodes: SearchProductNode[] = (result?.nodes ?? []).map((n) => ({
      ...n,
      productName: n.itemName ?? n.productName ?? '',
    }));

    return {
      data: nodes,
      pageInfo: result?.pageInfo ?? { page, limit, hasNextPage: false },
    };
  }
}
