import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Min,
} from 'class-validator';
import { OfferStatus } from '../../domain/offer-status.enum';
import { OfferStore } from '../../domain/offer-store.enum';
import { OfferCategory } from '../../domain/offer-category.enum';
import { PublishTarget } from '../../domain/offer-publish-target.enum';

export class CreateOfferDto {
  @IsString()
  title: string;

  @IsNumber()
  @Min(0)
  originalPrice: number;

  @IsNumber()
  @Min(0)
  discountedPrice: number;

  @IsUrl()
  link: string;

  @IsEnum(OfferStore)
  store: OfferStore;

  @IsEnum(OfferStatus)
  status: OfferStatus;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @IsOptional()
  @IsEnum(OfferCategory)
  category?: OfferCategory;

  @IsOptional()
  @IsEnum(PublishTarget)
  publishTarget?: PublishTarget;

  @IsOptional()
  @IsUUID()
  importBatch?: string;

  @IsOptional()
  @IsString()
  couponCode?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
}
