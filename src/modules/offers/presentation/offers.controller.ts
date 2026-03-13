import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { CreateOfferUseCase } from '../application/use-cases/create-offer.use-case';
import { ListOffersUseCase, ListOffersResult } from '../application/use-cases/list-offers.use-case';
import { CreateOfferDto } from '../application/dto/create-offer.dto';
import { ListOffersDto } from '../application/dto/list-offers.dto';

@Controller('offers')
export class OffersController {
  constructor(
    private readonly createOfferUseCase: CreateOfferUseCase,
    private readonly listOffersUseCase: ListOffersUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateOfferDto): Promise<void> {
    await this.createOfferUseCase.execute(dto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  async list(@Query() dto: ListOffersDto): Promise<ListOffersResult> {
    return this.listOffersUseCase.execute(dto);
  }
}
