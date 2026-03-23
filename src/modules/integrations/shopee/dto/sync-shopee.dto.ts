import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class SyncShopeeDto {
  @IsOptional()
  @IsString()
  keyword?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  limit?: number;
}
