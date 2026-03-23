import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { OfferCategory } from '../../domain/offer-category.enum';
import { GeminiCategorizationService } from '../services/gemini-categorization.service';

@Injectable()
export class CategorizeOfferUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
    private readonly geminiService: GeminiCategorizationService,
  ) {}

  async execute(id: string): Promise<{ category: OfferCategory }> {
    const offer = await this.offersRepository.findById(id);

    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    const category = await this.geminiService.categorize(offer.title);
    await this.offersRepository.update(id, { category });

    return { category };
  }
}
