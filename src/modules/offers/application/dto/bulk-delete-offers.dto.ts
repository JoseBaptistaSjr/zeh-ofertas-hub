import { IsArray, IsUUID } from 'class-validator';

export class BulkDeleteOffersDto {
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[];
}
