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
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OfferStatus } from '../../domain/offer-status.enum';
import { OfferStore } from '../../domain/offer-store.enum';
import { OfferCategory } from '../../domain/offer-category.enum';
import { PublishTarget } from '../../domain/offer-publish-target.enum';

export class CreateOfferDto {
  @ApiProperty({ example: 'iPhone 15 Pro 256GB Titânio Natural' })
  @IsString()
  title: string;

  @ApiProperty({ example: 9499.0 })
  @IsNumber()
  @Min(0)
  originalPrice: number;

  @ApiProperty({ example: 7299.0 })
  @IsNumber()
  @Min(0)
  discountedPrice: number;

  @ApiProperty({ example: 'https://shopee.com.br/product/456/101' })
  @IsUrl()
  link: string;

  @ApiProperty({ enum: OfferStore })
  @IsEnum(OfferStore)
  store: OfferStore;

  @ApiProperty({ enum: OfferStatus })
  @IsEnum(OfferStatus)
  status: OfferStatus;

  @ApiPropertyOptional({ example: 'Chip A17 Pro, câmera 48MP, USB-C.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: 'https://images.unsplash.com/photo-xxx?w=600',
  })
  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @ApiPropertyOptional({ enum: OfferCategory })
  @IsOptional()
  @IsEnum(OfferCategory)
  category?: OfferCategory;

  @ApiPropertyOptional({ enum: PublishTarget })
  @IsOptional()
  @IsEnum(PublishTarget)
  publishTarget?: PublishTarget;

  @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsOptional()
  @IsUUID()
  importBatch?: string;

  @ApiPropertyOptional({ example: 'PROMO10' })
  @IsOptional()
  @IsString()
  couponCode?: string;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.000Z' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({ example: 'https://exemplo.com/video.mp4' })
  @IsOptional()
  @IsString()
  videoUrl?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
}
