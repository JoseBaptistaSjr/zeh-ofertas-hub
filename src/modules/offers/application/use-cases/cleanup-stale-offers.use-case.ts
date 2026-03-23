import { Inject, Injectable } from '@nestjs/common';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';

@Injectable()
export class CleanupStaleOffersUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(olderThanHours: number = 72): Promise<{ deleted: number }> {
    return this.offersRepository.deleteStaleOffers(olderThanHours);
  }
}
