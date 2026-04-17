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
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam } from '@nestjs/swagger';
import { WishlistService } from '../wishlist.service';

@ApiTags('Wishlist')
@ApiBearerAuth('JWT')
@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @ApiOperation({ summary: 'Favoritar/desfavoritar oferta (toggle)' })
  @ApiParam({ name: 'offerId', type: String, format: 'uuid' })
  @Post(':offerId/toggle')
  @HttpCode(HttpStatus.OK)
  async toggle(
    @Param('offerId', ParseUUIDPipe) offerId: string,
    @Req() req: any,
  ): Promise<{ isFavorite: boolean }> {
    const userId = req.user.userId;
    return this.wishlistService.toggleFavorite(userId, offerId);
  }

  @ApiOperation({ summary: 'Listar ofertas favoritadas (hidratadas)' })
  @Get()
  @HttpCode(HttpStatus.OK)
  async getWishlist(@Req() req: any): Promise<any[]> {
    const userId = req.user.userId;
    return this.wishlistService.getUserWishlist(userId);
  }

  @ApiOperation({ summary: 'Listar IDs das ofertas favoritadas' })
  @Get('ids')
  @HttpCode(HttpStatus.OK)
  async getFavoriteIds(@Req() req: any): Promise<{ ids: string[] }> {
    const userId = req.user.userId;
    const ids = await this.wishlistService.getUserFavoriteIds(userId);
    return { ids };
  }

  @ApiOperation({ summary: 'Verificar se oferta está favoritada' })
  @ApiParam({ name: 'offerId', type: String, format: 'uuid' })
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
