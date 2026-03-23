import { Inject, Injectable } from '@nestjs/common';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';

export interface RollbackImportResult {
  deleted: number;
  batchId: string | null;
}

@Injectable()
export class RollbackImportUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(): Promise<RollbackImportResult> {
    const batchId = await this.offersRepository.findLastImportBatch();

    if (!batchId) {
      return { deleted: 0, batchId: null };
    }

    const deleted = await this.offersRepository.deleteByImportBatch(batchId);

    return { deleted, batchId };
  }
}
