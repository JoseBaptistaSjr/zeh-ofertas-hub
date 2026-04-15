// Entidade de domínio pura — sem decoradores TypeORM ou dependências de framework.
// Conforme Clean Architecture, a camada de domínio não conhece detalhes de persistência.
import { OfferStatus } from './offer-status.enum';
import { OfferStore } from './offer-store.enum';
import { OfferCategory } from './offer-category.enum';
import { PublishTarget } from './offer-publish-target.enum';

export class Offer {
  readonly id: string;
  readonly title: string;
  readonly discountedPrice: number;
  readonly originalPrice: number;
  readonly link: string;
  readonly imageUrl: string;
  readonly store: OfferStore;
  readonly status: OfferStatus;
  readonly category: OfferCategory;
  readonly publishTarget: PublishTarget;
  readonly publishedAt?: Date;
  readonly importBatch?: string;
  readonly couponCode?: string;
  readonly expiresAt?: Date;
  readonly clicks: number;
  readonly videoUrl?: string | null;
  readonly isFeatured?: boolean;
  readonly reportsCount?: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props?: {
    id: string;
    title: string;
    discountedPrice: number;
    originalPrice: number;
    link: string;
    imageUrl: string;
    store: OfferStore;
    status: OfferStatus;
    category?: OfferCategory;
    publishTarget?: PublishTarget;
    publishedAt?: Date;
    importBatch?: string;
    couponCode?: string;
    expiresAt?: Date;
    clicks?: number;
    videoUrl?: string | null;
    isFeatured?: boolean;
    reportsCount?: number;
    createdAt: Date;
    updatedAt: Date;
  }) {
    if (props) {
      this.id = props.id;
      this.title = props.title;
      this.discountedPrice = props.discountedPrice;
      this.originalPrice = props.originalPrice;
      this.link = props.link;
      this.imageUrl = props.imageUrl;
      this.store = props.store;
      this.status = props.status;
      this.category = props.category ?? OfferCategory.OTHER;
      this.publishTarget = props.publishTarget ?? PublishTarget.APP_ONLY;
      this.publishedAt = props.publishedAt;
      this.importBatch = props.importBatch;
      this.couponCode = props.couponCode;
      this.expiresAt = props.expiresAt;
      this.clicks = props.clicks ?? 0;
      this.videoUrl = props.videoUrl ?? null;
      this.isFeatured = props.isFeatured ?? false;
      this.reportsCount = props.reportsCount ?? 0;
      this.createdAt = props.createdAt;
      this.updatedAt = props.updatedAt;
    }
  }
}
