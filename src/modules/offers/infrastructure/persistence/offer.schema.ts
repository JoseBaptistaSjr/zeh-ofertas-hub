import { EntitySchema } from 'typeorm';
import { OfferStatus } from '../../domain/offer-status.enum';
import { OfferStore } from '../../domain/offer-store.enum';
import { OfferCategory } from '../../domain/offer-category.enum';
import { PublishTarget } from '../../domain/offer-publish-target.enum';
import { Offer } from '../../domain/offer.entity';

export const OfferSchema = new EntitySchema<Offer>({
  name: 'Offer',
  tableName: 'offers',
  target: Offer,
  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
    },
    title: {
      type: 'varchar',
      length: 255,
      nullable: false,
    },
    discountedPrice: {
      type: 'decimal',
      precision: 10,
      scale: 2,
      name: 'discounted_price',
      nullable: false,
    },
    originalPrice: {
      type: 'decimal',
      precision: 10,
      scale: 2,
      name: 'original_price',
      nullable: false,
    },
    link: {
      type: 'text',
      nullable: false,
    },
    imageUrl: {
      type: 'text',
      name: 'image_url',
      nullable: true,
    },
    store: {
      type: 'varchar',
      length: 50,
      enum: OfferStore,
      nullable: false,
    },
    status: {
      type: 'varchar',
      length: 50,
      enum: OfferStatus,
      nullable: false,
    },
    category: {
      type: 'varchar',
      length: 50,
      enum: OfferCategory,
      nullable: false,
      default: OfferCategory.OTHER,
    },
    publishTarget: {
      type: 'varchar',
      length: 20,
      name: 'publish_target',
      enum: PublishTarget,
      nullable: false,
      default: PublishTarget.APP_ONLY,
    },
    publishedAt: {
      type: 'timestamp with time zone',
      name: 'published_at',
      nullable: true,
    },
    importBatch: {
      type: 'uuid',
      name: 'import_batch',
      nullable: true,
    },
    couponCode: {
      type: 'varchar',
      length: 100,
      name: 'coupon_code',
      nullable: true,
    },
    expiresAt: {
      type: 'timestamp',
      name: 'expires_at',
      nullable: true,
    },
    clicks: {
      type: 'int',
      name: 'clicks',
      default: 0,
      nullable: false,
    },
    videoUrl: {
      type: 'text',
      name: 'video_url',
      nullable: true,
    },
    isFeatured: {
      type: 'boolean',
      name: 'is_featured',
      default: false,
      nullable: false,
    },
    reportsCount: {
      type: 'int',
      name: 'reports_count',
      default: 0,
      nullable: false,
    },
    createdAt: {
      type: 'timestamp with time zone',
      name: 'created_at',
      createDate: true,
    },
    updatedAt: {
      type: 'timestamp with time zone',
      name: 'updated_at',
      updateDate: true,
    },
  },
});
