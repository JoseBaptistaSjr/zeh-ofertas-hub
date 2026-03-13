import { Offer } from './offer.entity';

export const OFFERS_REPOSITORY = Symbol('OFFERS_REPOSITORY');

export interface IOffersRepository {
  save(offer: Offer): Promise<void>;
  findAll(page: number, limit: number): Promise<{ data: Offer[]; total: number }>;
}
