import {
  Controller,
  Get,
  Post,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { WishlistService } from '../wishlist.service';

@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Post(':offerId/toggle')
  @HttpCode(HttpStatus.OK)
  async toggle(
    @Param('offerId', ParseUUIDPipe) offerId: string,
    @Req() req: any,
  ): Promise<{ isFavorite: boolean }> {
    const userId = req.user.userId;
    return this.wishlistService.toggleFavorite(userId, offerId);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  async getWishlist(@Req() req: any): Promise<any[]> {
    const userId = req.user.userId;
    return this.wishlistService.getUserWishlist(userId);
  }

  @Get('ids')
  @HttpCode(HttpStatus.OK)
  async getFavoriteIds(@Req() req: any): Promise<{ ids: string[] }> {
    const userId = req.user.userId;
    const ids = await this.wishlistService.getUserFavoriteIds(userId);
    return { ids };
  }

  @Get(':offerId/check')
  @HttpCode(HttpStatus.OK)
  async check(
    @Param('offerId', ParseUUIDPipe) offerId: string,
    @Req() req: any,
  ): Promise<{ isFavorite: boolean }> {
    const userId = req.user.userId;
    const isFavorite = await this.wishlistService.isOfferFavorited(userId, offerId);
    return { isFavorite };
  }
}
