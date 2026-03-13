import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OFFERS_REPOSITORY } from './domain/offers-repository.interface';
import { OfferSchema } from './infrastructure/persistence/offer.schema';
import { TypeOrmOffersRepository } from './infrastructure/repositories/typeorm-offers.repository';
import { CreateOfferUseCase } from './application/use-cases/create-offer.use-case';
import { OffersController } from './presentation/offers.controller';

@Module({
  imports: [TypeOrmModule.forFeature([OfferSchema])],
  controllers: [OffersController],
  providers: [
    CreateOfferUseCase,
    {
      provide: OFFERS_REPOSITORY,
      useClass: TypeOrmOffersRepository,
    },
  ],
  exports: [],
})
export class OffersModule {}
