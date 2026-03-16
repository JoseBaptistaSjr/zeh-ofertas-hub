import { Inject, Injectable } from '@nestjs/common';
import { Offer } from '../../domain/offer.entity';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OfferCategory } from '../../domain/offer-category.enum';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { CreateOfferDto } from '../dto/create-offer.dto';

@Injectable()
export class CreateOfferUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(dto: CreateOfferDto): Promise<Offer> {
    const now = new Date();

    const offer = new Offer({
      id: crypto.randomUUID(),
      title: dto.title,
      discountedPrice: dto.discountedPrice,
      originalPrice: dto.originalPrice,
      link: dto.link,
      imageUrl: dto.imageUrl ?? '',
      store: dto.store,
      status: dto.status,
      category: dto.category ?? OfferCategory.OTHER,
      createdAt: now,
      updatedAt: now,
    });

    return this.offersRepository.save(offer);
  }
}
