import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WishlistSchema } from './infrastructure/persistence/wishlist.schema';
import { WishlistService } from './wishlist.service';
import { WishlistController } from './presentation/wishlist.controller';

@Module({
  imports: [TypeOrmModule.forFeature([WishlistSchema])],
  controllers: [WishlistController],
  providers: [WishlistService],
  exports: [WishlistService],
})
export class WishlistModule {}
