import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { Offer } from '../../domain/offer.entity';
import { OfferSchema } from '../persistence/offer.schema';

@Injectable()
export class TypeOrmOffersRepository implements IOffersRepository {
  constructor(private readonly dataSource: DataSource) {}

  async save(offer: Offer): Promise<void> {
    await this.dataSource.getRepository(OfferSchema).save(offer);
  }
}
