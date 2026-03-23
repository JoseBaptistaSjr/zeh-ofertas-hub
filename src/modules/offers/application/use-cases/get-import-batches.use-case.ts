import { Inject, Injectable } from '@nestjs/common';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';

@Injectable()
export class GetImportBatchesUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(): Promise<string[]> {
    return this.offersRepository.findDistinctBatches();
  }
}
