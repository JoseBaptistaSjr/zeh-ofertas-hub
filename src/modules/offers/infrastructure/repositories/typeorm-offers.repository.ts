import { Injectable } from '@nestjs/common';
import { DataSource, ILike } from 'typeorm';
import type { IOffersRepository, OfferFilters } from '../../domain/offers-repository.interface';
import { Offer } from '../../domain/offer.entity';
import { OfferSchema } from '../persistence/offer.schema';

@Injectable()
export class TypeOrmOffersRepository implements IOffersRepository {
  constructor(private readonly dataSource: DataSource) {}

  async save(offer: Offer): Promise<Offer> {
    return this.dataSource.getRepository(OfferSchema).save(offer);
  }

  async findById(id: string): Promise<Offer | null> {
    return this.dataSource.getRepository(OfferSchema).findOneBy({ id });
  }

  async update(id: string, offer: Partial<Offer>): Promise<void> {
    await this.dataSource.getRepository(OfferSchema).update(id, offer);
  }

  async delete(id: string): Promise<void> {
    await this.dataSource.getRepository(OfferSchema).delete({ id });
  }

  async incrementClicks(id: string): Promise<void> {
    await this.dataSource.getRepository(OfferSchema).increment({ id }, 'clicks', 1);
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
