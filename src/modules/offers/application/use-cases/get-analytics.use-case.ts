import { Inject, Injectable } from '@nestjs/common';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { PublishTarget } from '../../domain/offer-publish-target.enum';

export interface OffersByStore {
  store: string;
  offerCount: number;
  totalClicks: number;
}

export interface OffersByStatus {
  status: string;
  offerCount: number;
}

export interface TopOffer {
  id: string;
  title: string;
  store: string;
  clicks: number;
}

export interface AnalyticsResult {
  totalOffers: number;
  totalClicks: number;
  offersByStore: OffersByStore[];
  offersByStatus: OffersByStatus[];
  topOffers: TopOffer[];
}

@Injectable()
export class GetAnalyticsUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(publishTarget?: PublishTarget): Promise<AnalyticsResult> {
    return this.offersRepository.getAnalytics(publishTarget);
  }
}
