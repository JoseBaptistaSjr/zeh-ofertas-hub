import { Inject, Injectable } from '@nestjs/common';
import { Offer } from '../../domain/offer.entity';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OfferCategory } from '../../domain/offer-category.enum';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { CreateOfferDto } from '../dto/create-offer.dto';
import { GeminiCategorizationService } from '../services/gemini-categorization.service';

@Injectable()
export class CreateOfferUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
    private readonly geminiService: GeminiCategorizationService,
  ) {}

  async execute(dto: CreateOfferDto): Promise<Offer> {
    const now = new Date();

    let category = dto.category;
    if (!category) {
      category = await this.geminiService.categorize(
        dto.title,
        dto.description,
      );
    }

    const offer = new Offer({
      id: crypto.randomUUID(),
      title: dto.title,
      discountedPrice: dto.discountedPrice,
      originalPrice: dto.originalPrice,
      link: dto.link,
      imageUrl: dto.imageUrl ?? '',
      store: dto.store,
      status: dto.status,
      category: category ?? OfferCategory.OTHER,
      publishTarget: dto.publishTarget,
      importBatch: dto.importBatch,
      couponCode: dto.couponCode,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      videoUrl: dto.videoUrl ?? null,
      createdAt: now,
      updatedAt: now,
    });

    return this.offersRepository.save(offer);
  }
}
