import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ShopeeService } from './shopee.service';
import { ShopeeController } from './shopee.controller';
import { OffersModule } from '../../offers/offers.module';

@Module({
  imports: [HttpModule, OffersModule],
  providers: [ShopeeService],
  controllers: [ShopeeController],
})
export class ShopeeModule {}
