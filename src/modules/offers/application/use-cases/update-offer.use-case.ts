import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { OfferStatus } from '../../domain/offer-status.enum';
import { UpdateOfferDto } from '../dto/update-offer.dto';

@Injectable()
export class UpdateOfferUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
  ) {}

  async execute(id: string, dto: UpdateOfferDto): Promise<void> {
    const entity = await this.offersRepository.findById(id);

    if (!entity) {
      throw new NotFoundException('Offer not found');
    }

    const finalDiscounted = dto.discountedPrice ?? entity.discountedPrice;
    const finalOriginal = dto.originalPrice ?? entity.originalPrice;

    if (finalDiscounted >= finalOriginal) {
      throw new BadRequestException(
        'discountedPrice must be less than originalPrice',
      );
    }

    if (
      entity.status === OfferStatus.EXPIRED &&
      dto.status === OfferStatus.ACTIVE
    ) {
      throw new BadRequestException('Cannot reactivate an expired offer');
    }

    const { expiresAt, ...rest } = dto;
    await this.offersRepository.update(id, {
      ...rest,
      ...(expiresAt !== undefined && {
        expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      }),
    });
  }
}
