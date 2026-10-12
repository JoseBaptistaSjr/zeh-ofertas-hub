import { Offer } from './offer.entity';
import { OfferStore } from './offer-store.enum';
import { OfferStatus } from './offer-status.enum';
import { OfferCategory } from './offer-category.enum';
import { PublishTarget } from './offer-publish-target.enum';
import type { AnalyticsResult } from '../application/use-cases/get-analytics.use-case';

export const OFFERS_REPOSITORY = Symbol('OFFERS_REPOSITORY');

export interface OfferFilters {
  store?: OfferStore;
  status?: OfferStatus;
  category?: OfferCategory;
  publishTarget?: PublishTarget;
  origin?: 'app';
  search?: string;
  orderByClicks?: 'asc' | 'desc';
  importBatch?: string;
  isFeatured?: boolean;
}

export interface IOffersRepository {
  save(offer: Offer): Promise<Offer>;
  findAll(
    page: number,
    limit: number,
    filters?: OfferFilters,
  ): Promise<{ data: Offer[]; total: number }>;
  findById(id: string): Promise<Offer | null>;
  update(id: string, offer: Partial<Offer>): Promise<void>;
  delete(id: string): Promise<void>;
  incrementClicks(id: string): Promise<void>;
  incrementReportsCount(id: string): Promise<void>;
  getAnalytics(publishTarget?: PublishTarget): Promise<AnalyticsResult>;
  deleteStaleOffers(hoursWithoutClicks: number): Promise<{ deleted: number }>;
  findLastImportBatch(): Promise<string | null>;
  deleteByImportBatch(batchId: string): Promise<number>;
  findDistinctBatches(): Promise<string[]>;
}
