import { Inject, Injectable } from '@nestjs/common';
import { Offer } from '../../domain/offer.entity';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { ListOffersDto } from '../dto/list-offers.dto';

export interface ListOffersResult {
  data: Offer[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class ListOffersUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(dto: ListOffersDto): Promise<ListOffersResult> {
    const {
      page,
      limit,
      store,
      status,
      category,
      search,
      orderByClicks,
      publishTarget,
      origin,
      importBatch,
    } = dto;
    const { data, total } = await this.offersRepository.findAll(page, limit, {
      store,
      status,
      category,
      search,
      orderByClicks,
      publishTarget,
      origin,
      importBatch,
    });

    return { data, total, page, limit };
  }
}
