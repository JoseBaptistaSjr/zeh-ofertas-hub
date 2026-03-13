import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CreateOfferUseCase } from '../application/use-cases/create-offer.use-case';
import { CreateOfferDto } from '../application/dto/create-offer.dto';

@Controller('offers')
export class OffersController {
  constructor(private readonly createOfferUseCase: CreateOfferUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateOfferDto): Promise<void> {
    await this.createOfferUseCase.execute(dto);
  }
}
