import { Injectable } from '@nestjs/common';
import { DataSource, ILike } from 'typeorm';
import type { IOffersRepository, OfferFilters } from '../../domain/offers-repository.interface';
import type { AnalyticsResult } from '../../application/use-cases/get-analytics.use-case';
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
      ...(filters?.category && { category: filters.category }),
      ...(filters?.search && { title: ILike(`%${filters.search}%`) }),
    };

    const order = filters?.orderByClicks
      ? { clicks: filters.orderByClicks.toUpperCase() as 'ASC' | 'DESC' }
      : { createdAt: 'DESC' as const };

    const [data, total] = await this.dataSource.getRepository(OfferSchema).findAndCount({
      where,
      order,
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data, total };
  }

  async deleteStaleOffers(hoursWithoutClicks: number): Promise<{ deleted: number }> {
    const result = await this.dataSource.getRepository(OfferSchema)
      .createQueryBuilder()
      .delete()
      .where('clicks = 0')
      .andWhere(`created_at < NOW() - INTERVAL '${hoursWithoutClicks} hours'`)
      .execute();

    return { deleted: result.affected ?? 0 };
  }

  async getAnalytics(): Promise<AnalyticsResult> {
    const repo = this.dataSource.getRepository(OfferSchema);

    const totalsRaw = await repo
      .createQueryBuilder('offer')
      .select('COUNT(offer.id)', 'totalOffers')
      .addSelect('SUM(offer.clicks)', 'totalClicks')
      .getRawOne<{ totalOffers: string; totalClicks: string | null }>();

    const byStoreRaw = await repo
      .createQueryBuilder('offer')
      .select('offer.store', 'store')
      .addSelect('COUNT(offer.id)', 'offerCount')
      .addSelect('SUM(offer.clicks)', 'totalClicks')
      .groupBy('offer.store')
      .orderBy('SUM(offer.clicks)', 'DESC')
      .getRawMany<{ store: string; offerCount: string; totalClicks: string | null }>();

    const byStatusRaw = await repo
      .createQueryBuilder('offer')
      .select('offer.status', 'status')
      .addSelect('COUNT(offer.id)', 'offerCount')
      .groupBy('offer.status')
      .getRawMany<{ status: string; offerCount: string }>();

    const topOffersRaw = await repo
      .createQueryBuilder('offer')
      .select(['offer.id', 'offer.title', 'offer.store', 'offer.clicks'])
      .orderBy('offer.clicks', 'DESC')
      .limit(5)
      .getMany();

    return {
      totalOffers: Number(totalsRaw?.totalOffers ?? 0),
      totalClicks: Number(totalsRaw?.totalClicks ?? 0),
      offersByStore: byStoreRaw.map(row => ({
        store:       row.store,
        offerCount:  Number(row.offerCount),
        totalClicks: Number(row.totalClicks ?? 0),
      })),
      offersByStatus: byStatusRaw.map(row => ({
        status:     row.status,
        offerCount: Number(row.offerCount),
      })),
      topOffers: topOffersRaw.map(o => ({
        id:     o.id,
        title:  o.title,
        store:  o.store,
        clicks: o.clicks,
      })),
    };
  }
}
