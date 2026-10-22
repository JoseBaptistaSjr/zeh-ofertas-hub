import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { OfferStore } from '../../domain/offer-store.enum';
import { OfferStatus } from '../../domain/offer-status.enum';
import { OfferCategory } from '../../domain/offer-category.enum';
import { PublishTarget } from '../../domain/offer-publish-target.enum';

export class ListOffersDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @IsOptional()
  @IsEnum(OfferStore)
  store?: OfferStore;

  @IsOptional()
  @IsEnum(OfferStatus)
  status?: OfferStatus;

  @IsOptional()
  @IsEnum(OfferCategory)
  category?: OfferCategory;

  @IsOptional()
  @IsString()
  @MinLength(3)
  search?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  orderByClicks?: 'asc' | 'desc';

  @IsOptional()
  @IsEnum(PublishTarget)
  publishTarget?: PublishTarget;

  @IsOptional()
  @IsIn(['app'])
  origin?: 'app';

  @IsOptional()
  @IsString()
  importBatch?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  isFeatured?: boolean;
}
