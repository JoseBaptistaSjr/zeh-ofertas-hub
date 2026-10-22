import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsNotEmpty,
  IsString,
  ValidateBy,
} from 'class-validator';
import { isAllowedScrapeUrl } from '../application/url-allowlist';

/** Máximo de links por lote: cada um vira até 2 requests de saída. */
export const MAX_BATCH_LINKS = 20;

const ALLOWED_URL_MESSAGE =
  'link precisa ser https e de um domínio permitido (shopee.com.br, www.shopee.com.br, s.shopee.com.br)';

const IsAllowedScrapeUrl = (each = false) =>
  ValidateBy(
    { name: 'isAllowedScrapeUrl', validator: { validate: isAllowedScrapeUrl } },
    { each, message: ALLOWED_URL_MESSAGE },
  );

export class ExtractImageDto {
  @IsString()
  @IsNotEmpty()
  @IsAllowedScrapeUrl()
  link: string;
}

export class ExtractImageBatchDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_BATCH_LINKS)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @IsAllowedScrapeUrl(true)
  links: string[];
}
