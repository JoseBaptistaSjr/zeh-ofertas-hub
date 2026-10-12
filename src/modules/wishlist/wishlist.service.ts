import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { WishlistSchema } from './infrastructure/persistence/wishlist.schema';
import { OfferSchema } from '../offers/infrastructure/persistence/offer.schema';

@Injectable()
export class WishlistService {
  private readonly logger = new Logger(WishlistService.name);

  constructor(private readonly dataSource: DataSource) {}

  async toggleFavorite(
    userId: string,
    offerId: string,
  ): Promise<{ isFavorite: boolean }> {
    const repo = this.dataSource.getRepository(WishlistSchema);

    const existing = await repo.findOne({
      where: { userId, offerId },
    });

    if (existing) {
      await repo.delete({ userId, offerId });
      this.logger.debug(
        `User ${userId} removed offer ${offerId} from wishlist`,
      );
      return { isFavorite: false };
    }

    await repo.save({ userId, offerId });
    this.logger.debug(`User ${userId} added offer ${offerId} to wishlist`);
    return { isFavorite: true };
  }

  async getUserWishlist(userId: string): Promise<any[]> {
    const offerRepo = this.dataSource.getRepository(OfferSchema);

    const offers = await offerRepo
      .createQueryBuilder('offer')
      .innerJoin('wishlist', 'w', 'w.offer_id = offer.id')
      .where('w.user_id = :userId', { userId })
      .orderBy('w.created_at', 'DESC')
      .getMany();

    return offers;
  }

  async isOfferFavorited(userId: string, offerId: string): Promise<boolean> {
    const repo = this.dataSource.getRepository(WishlistSchema);
    const count = await repo.count({ where: { userId, offerId } });
    return count > 0;
  }

  async getUserFavoriteIds(userId: string): Promise<string[]> {
    const results = await this.dataSource.query<{ offer_id: string }[]>(
      `SELECT offer_id FROM wishlist WHERE user_id = $1`,
      [userId],
    );
    return results.map((r) => r.offer_id);
  }
}
