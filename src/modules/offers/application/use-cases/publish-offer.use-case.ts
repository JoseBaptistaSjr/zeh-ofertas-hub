import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import {
  findMissingEnv,
  IntegrationDisabledError,
} from '../../../../shared/integrations/integration-disabled.error';

const MAKE_ENV = ['MAKE_WEBHOOK_URL', 'MAKE_WEBHOOK_API_KEY'] as const;

@Injectable()
export class PublishOfferUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
    private readonly httpService: HttpService,
    private readonly config: ConfigService,
  ) {}

  async execute(id: string): Promise<void> {
    const offer = await this.offersRepository.findById(id);

    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    const missing = findMissingEnv(this.config, MAKE_ENV);
    if (missing.length > 0) {
      throw new IntegrationDisabledError(
        'Make (webhook de publicação)',
        missing,
      );
    }

    try {
      await firstValueFrom(
        this.httpService.post(
          this.config.getOrThrow<string>('MAKE_WEBHOOK_URL'),
          {
            title: offer.title,
            discountedPrice: offer.discountedPrice,
            originalPrice: offer.originalPrice,
            imageUrl: offer.imageUrl,
            link: offer.link,
            store: offer.store,
            trackingUrl: `${this.config.get<string>('APP_URL', 'http://localhost:3000')}/offers/${offer.id}/track`,
          },
          {
            headers: {
              'x-make-apikey': this.config.getOrThrow<string>(
                'MAKE_WEBHOOK_API_KEY',
              ),
            },
          },
        ),
      );
    } catch {
      throw new BadRequestException('Failed to trigger Make webhook');
    }
  }
}
