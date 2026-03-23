import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as crypto from 'crypto';
import { CreateOfferUseCase } from '../../offers/application/use-cases/create-offer.use-case';
import { OfferStore } from '../../offers/domain/offer-store.enum';
import { OfferStatus } from '../../offers/domain/offer-status.enum';

export interface SyncResult {
  imported: number;
  failed: number;
  errors: string[];
}

@Injectable()
export class ShopeeService {
  private readonly logger = new Logger(ShopeeService.name);
  private readonly appId: string;
  private readonly secret: string;
  private readonly apiUrl = 'https://open-api.affiliate.shopee.com.my/graphql';

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly createOfferUseCase: CreateOfferUseCase,
  ) {
    this.appId = this.configService.get<string>('SHOPEE_APP_ID', '');
    this.secret = this.configService.get<string>('SHOPEE_SECRET', '');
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
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async syncOffers(keyword?: string, limit = 10): Promise<SyncResult> {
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
        this.httpService.post(this.apiUrl, { query, variables }, { headers }),
      );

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
              this.httpService.post(
                this.apiUrl,
                { query: shortLinkMutation, variables: shortLinkVariables },
                { headers: slHeaders },
              ),
            );
            finalLink = slResponse.data?.data?.generateShortLink?.shortLink ?? node.offerLink;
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
          errors.push(err instanceof Error ? err.message : `Failed to import item ${node.itemId}`);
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
        this.httpService.post(this.apiUrl, { query, variables }, { headers }),
      );

      const nodes = response.data?.data?.productOfferV2?.nodes ?? [];

      for (const node of nodes) {
        try {
          await this.delay(200);

          // priceMin is in cents
          const discountedPrice = node.priceMin ? node.priceMin / 100 : 0;
          const originalPrice = node.priceMax ? node.priceMax / 100 : discountedPrice;

          await this.createOfferUseCase.execute({
            title: node.itemName,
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
          errors.push(err instanceof Error ? err.message : `Failed to import item ${node.itemId}`);
        }
      }
    } catch (err) {
      this.logger.error('Shopee sync-products failed', err);
      errors.push(err instanceof Error ? err.message : 'Shopee API error');
      failed++;
    }

    return { imported, failed, errors };
  }
}
