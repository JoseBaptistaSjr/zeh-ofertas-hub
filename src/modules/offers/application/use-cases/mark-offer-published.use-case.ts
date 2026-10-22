import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Offer } from '../../domain/offer.entity';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { PublishTarget } from '../../domain/offer-publish-target.enum';

@Injectable()
export class MarkOfferPublishedUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(id: string): Promise<Offer> {
    const offer = await this.offersRepository.findById(id);

    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    if (offer.publishTarget === PublishTarget.APP_ONLY) {
      throw new BadRequestException(
        'Cannot mark as published: publishTarget is APP_ONLY',
      );
    }

    await this.offersRepository.update(id, { publishedAt: new Date() });

    const updated = await this.offersRepository.findById(id);
    return updated!;
  }
}
