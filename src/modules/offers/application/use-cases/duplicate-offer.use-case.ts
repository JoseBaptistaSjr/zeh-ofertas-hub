import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Offer } from '../../domain/offer.entity';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';

@Injectable()
export class DuplicateOfferUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(id: string): Promise<Offer> {
    const offer = await this.offersRepository.findById(id);

    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    const now = new Date();
    const duplicate = new Offer({
      id: crypto.randomUUID(),
      title: offer.title,
      discountedPrice: offer.discountedPrice,
      originalPrice: offer.originalPrice,
      link: offer.link,
      imageUrl: offer.imageUrl,
      store: offer.store,
      status: offer.status,
      category: offer.category,
      publishTarget: offer.publishTarget,
      publishedAt: undefined,
      importBatch: undefined,
      couponCode: offer.couponCode,
      expiresAt: offer.expiresAt,
      clicks: 0,
      createdAt: now,
      updatedAt: now,
    });

    return this.offersRepository.save(duplicate);
  }
}
