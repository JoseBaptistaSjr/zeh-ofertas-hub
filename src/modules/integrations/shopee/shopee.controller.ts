import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import {
  ShopeeService,
  SearchProductsResult,
  SyncResult,
} from './shopee.service';
import { SearchShopeeDto } from './dto/search-shopee.dto';
import { SyncShopeeDto } from './dto/sync-shopee.dto';

@Controller('shopee')
export class ShopeeController {
  constructor(private readonly shopeeService: ShopeeService) {}

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  async sync(@Body() dto: SyncShopeeDto): Promise<SyncResult> {
    return this.shopeeService.syncOffers(dto.keyword, dto.limit);
  }

  @Post('sync-products')
  @HttpCode(HttpStatus.OK)
  async syncProducts(@Body() dto: SyncShopeeDto): Promise<SyncResult> {
    return this.shopeeService.syncProducts(dto.keyword, dto.limit);
  }

  @Get('search')
  @HttpCode(HttpStatus.OK)
  async search(@Query() dto: SearchShopeeDto): Promise<SearchProductsResult> {
    return this.shopeeService.searchProducts(dto);
  }
}
