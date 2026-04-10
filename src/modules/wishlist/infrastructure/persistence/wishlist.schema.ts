import { EntitySchema } from 'typeorm';
import { WishlistItem } from '../../domain/wishlist.entity';

export const WishlistSchema = new EntitySchema<WishlistItem>({
  name: 'WishlistItem',
  tableName: 'wishlist',
  target: WishlistItem,
  columns: {
    userId: {
      type: 'uuid',
      name: 'user_id',
      primary: true,
    },
    offerId: {
      type: 'uuid',
      name: 'offer_id',
      primary: true,
    },
    createdAt: {
      type: 'timestamptz',
      name: 'created_at',
      createDate: true,
    },
  },
});
