import { Injectable } from '@nestjs/common';
import { DataSource, ILike } from 'typeorm';
import type { IOffersRepository, OfferFilters } from '../../domain/offers-repository.interface';
import { Offer } from '../../domain/offer.entity';
import { OfferSchema } from '../persistence/offer.schema';

@Injectable()
export class TypeOrmOffersRepository implements IOffersRepository {
  constructor(private readonly dataSource: DataSource) {}

  async save(offer: Offer): Promise<void> {
    await this.dataSource.getRepository(OfferSchema).save(offer);
  }

  async findAll(page: number, limit: number, filters?: OfferFilters): Promise<{ data: Offer[]; total: number }> {
    const where = {
      ...(filters?.store && { store: filters.store }),
      ...(filters?.status && { status: filters.status }),
      // TODO: expandir para buscar em description quando necessário,
      // usando array de where: [{ title: ILike(...) }, { description: ILike(...) }]
      ...(filters?.search && { title: ILike(`%${filters.search}%`) }),
    };

    const [data, total] = await this.dataSource.getRepository(OfferSchema).findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data, total };
  }
}
