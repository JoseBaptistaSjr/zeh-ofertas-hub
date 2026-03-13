import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';

@Injectable()
export class DeleteOfferUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const offer = await this.offersRepository.findById(id);

    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    await this.offersRepository.delete(id);
  }
}
