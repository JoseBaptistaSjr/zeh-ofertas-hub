import type { SearchProductNode } from './shopee.service';

/** Envelope GraphQL da Shopee Affiliate API. */
export interface IShopeeGraphQLResponse<TData> {
  data?: TData;
  errors?: IShopeeGraphQLError[];
}

export interface IShopeeGraphQLError {
  message?: string;
  code?: string | number;
  extensions?: { code?: string | number };
}

/** Nó de shopeeOfferV2 (sem preço: a API não o fornece). */
export interface IShopeeOfferNode {
  itemId: string | number;
  itemName: string;
  offerLink: string;
  productLink?: string;
  priceMin?: number;
  priceMax?: number;
  shopName?: string;
}

/** Nó de productOfferV2; o nome vem em itemName (algumas versões usam productName). */
export type IProductOfferNode = Omit<SearchProductNode, 'productName'> & {
  itemName?: string;
  productName?: string;
};

export interface IShopeeOfferV2Data {
  shopeeOfferV2?: { nodes?: IShopeeOfferNode[] };
}

export interface IProductOfferV2Data {
  productOfferV2?: {
    nodes?: IProductOfferNode[];
    pageInfo?: { page: number; limit: number; hasNextPage: boolean };
  };
}

export interface IGenerateShortLinkData {
  generateShortLink?: { shortLink?: string };
}
