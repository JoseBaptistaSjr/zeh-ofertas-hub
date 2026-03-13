import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';

@Injectable()
export class PublishOfferUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
    private readonly httpService: HttpService,
  ) {}

  async execute(id: string): Promise<void> {
    const offer = await this.offersRepository.findById(id);

    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    try {
      await firstValueFrom(
        this.httpService.post(
          process.env.MAKE_WEBHOOK_URL!,
          {
            title: offer.title,
            discountedPrice: offer.discountedPrice,
            originalPrice: offer.originalPrice,
            imageUrl: offer.imageUrl,
            link: offer.link,
            store: offer.store,
            trackingUrl: `${process.env.APP_URL}/offers/${offer.id}/track`,
          },
          {
            headers: {
              'x-make-apikey': process.env.MAKE_WEBHOOK_API_KEY,
            },
          },
        ),
      );
    } catch {
      throw new BadRequestException('Failed to trigger Make webhook');
    }
  }
}
