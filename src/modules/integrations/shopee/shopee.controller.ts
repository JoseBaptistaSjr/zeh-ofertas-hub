import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ShopeeService, SyncResult } from './shopee.service';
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
}
