import { Injectable } from '@nestjs/common';
import { DataSource, ILike, In } from 'typeorm';
import type {
  IOffersRepository,
  OfferFilters,
} from '../../domain/offers-repository.interface';
import type { AnalyticsResult } from '../../application/use-cases/get-analytics.use-case';
import { Offer } from '../../domain/offer.entity';
import { PublishTarget } from '../../domain/offer-publish-target.enum';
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
    await this.dataSource
      .getRepository(OfferSchema)
      .increment({ id }, 'clicks', 1);
  }

  async incrementReportsCount(id: string): Promise<void> {
    await this.dataSource
      .getRepository(OfferSchema)
      .increment({ id }, 'reportsCount', 1);
  }

  async findAll(
    page: number,
    limit: number,
    filters?: OfferFilters,
  ): Promise<{ data: Offer[]; total: number }> {
    const publishTargetFilter =
      filters?.origin === 'app'
        ? { publishTarget: In([PublishTarget.APP_ONLY, PublishTarget.BOTH]) }
        : filters?.publishTarget
          ? { publishTarget: filters.publishTarget }
          : {};

    const where = {
      ...(filters?.store && { store: filters.store }),
      ...(filters?.status && { status: filters.status }),
      ...(filters?.category && { category: filters.category }),
      ...(filters?.search && { title: ILike(`%${filters.search}%`) }),
      ...(filters?.importBatch && { importBatch: filters.importBatch }),
      ...(filters?.isFeatured !== undefined && {
        isFeatured: filters.isFeatured,
      }),
      ...publishTargetFilter,
    };

    const order = filters?.orderByClicks
      ? { clicks: filters.orderByClicks.toUpperCase() as 'ASC' | 'DESC' }
      : { createdAt: 'DESC' as const };

    const [data, total] = await this.dataSource
      .getRepository(OfferSchema)
      .findAndCount({
        where,
        order,
        skip: (page - 1) * limit,
        take: limit,
      });

    return { data, total };
  }

  async deleteStaleOffers(
    hoursWithoutClicks: number,
  ): Promise<{ deleted: number }> {
    const result = await this.dataSource
      .getRepository(OfferSchema)
      .createQueryBuilder()
      .delete()
      .where('clicks = 0')
      .andWhere(`created_at < NOW() - INTERVAL '${hoursWithoutClicks} hours'`)
      .execute();

    return { deleted: result.affected ?? 0 };
  }

  async findLastImportBatch(): Promise<string | null> {
    const row = await this.dataSource
      .getRepository(OfferSchema)
      .createQueryBuilder('offer')
      .select('offer.importBatch', 'batchId')
      .where('offer.importBatch IS NOT NULL')
      .orderBy('offer.createdAt', 'DESC')
      .limit(1)
      .getRawOne<{ batchId: string }>();

    return row?.batchId ?? null;
  }

  async deleteByImportBatch(batchId: string): Promise<number> {
    const result = await this.dataSource
      .getRepository(OfferSchema)
      .createQueryBuilder()
      .delete()
      .where('import_batch = :batchId', { batchId })
      .execute();

    return result.affected ?? 0;
  }

  async findDistinctBatches(): Promise<string[]> {
    const rows = await this.dataSource
      .getRepository(OfferSchema)
      .createQueryBuilder('offer')
      .select('DISTINCT offer.importBatch', 'importBatch')
      .where('offer.importBatch IS NOT NULL')
      .orderBy('offer.importBatch', 'DESC')
      .getRawMany<{ importBatch: string }>();

    return rows.map((r) => r.importBatch);
  }

  async getAnalytics(publishTarget?: PublishTarget): Promise<AnalyticsResult> {
    const repo = this.dataSource.getRepository(OfferSchema);
    const pt = publishTarget;

    const totalsQb = repo
      .createQueryBuilder('offer')
      .select('COUNT(offer.id)', 'totalOffers')
      .addSelect('SUM(offer.clicks)', 'totalClicks');
    if (pt) totalsQb.where('offer.publishTarget = :pt', { pt });
    const totalsRaw = await totalsQb.getRawOne<{
      totalOffers: string;
      totalClicks: string | null;
    }>();

    const byStoreQb = repo
      .createQueryBuilder('offer')
      .select('offer.store', 'store')
      .addSelect('COUNT(offer.id)', 'offerCount')
      .addSelect('SUM(offer.clicks)', 'totalClicks')
      .groupBy('offer.store')
      .orderBy('SUM(offer.clicks)', 'DESC');
    if (pt) byStoreQb.where('offer.publishTarget = :pt', { pt });
    const byStoreRaw = await byStoreQb.getRawMany<{
      store: string;
      offerCount: string;
      totalClicks: string | null;
    }>();

    const byStatusQb = repo
      .createQueryBuilder('offer')
      .select('offer.status', 'status')
      .addSelect('COUNT(offer.id)', 'offerCount')
      .groupBy('offer.status');
    if (pt) byStatusQb.where('offer.publishTarget = :pt', { pt });
    const byStatusRaw = await byStatusQb.getRawMany<{
      status: string;
      offerCount: string;
    }>();

    const topOffersQb = repo
      .createQueryBuilder('offer')
      .select(['offer.id', 'offer.title', 'offer.store', 'offer.clicks'])
      .orderBy('offer.clicks', 'DESC')
      .limit(5);
    if (pt) topOffersQb.where('offer.publishTarget = :pt', { pt });
    const topOffersRaw = await topOffersQb.getMany();

    return {
      totalOffers: Number(totalsRaw?.totalOffers ?? 0),
      totalClicks: Number(totalsRaw?.totalClicks ?? 0),
      offersByStore: byStoreRaw.map((row) => ({
        store: row.store,
        offerCount: Number(row.offerCount),
        totalClicks: Number(row.totalClicks ?? 0),
      })),
      offersByStatus: byStatusRaw.map((row) => ({
        status: row.status,
        offerCount: Number(row.offerCount),
      })),
      topOffers: topOffersRaw.map((o) => ({
        id: o.id,
        title: o.title,
        store: o.store,
        clicks: o.clicks,
      })),
    };
  }
}
