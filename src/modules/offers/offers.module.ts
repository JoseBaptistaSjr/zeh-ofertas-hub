import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OFFERS_REPOSITORY } from './domain/offers-repository.interface';
import { OfferSchema } from './infrastructure/persistence/offer.schema';
import { TypeOrmOffersRepository } from './infrastructure/repositories/typeorm-offers.repository';
import { CreateOfferUseCase } from './application/use-cases/create-offer.use-case';
import { ListOffersUseCase } from './application/use-cases/list-offers.use-case';
import { UpdateOfferUseCase } from './application/use-cases/update-offer.use-case';
import { DeleteOfferUseCase } from './application/use-cases/delete-offer.use-case';
import { PublishOfferUseCase } from './application/use-cases/publish-offer.use-case';
import { TrackOfferUseCase } from './application/use-cases/track-offer.use-case';
import { GetAnalyticsUseCase } from './application/use-cases/get-analytics.use-case';
import { OffersController } from './presentation/offers.controller';

@Module({
  imports: [HttpModule, TypeOrmModule.forFeature([OfferSchema])],
  controllers: [OffersController],
  providers: [
    CreateOfferUseCase,
    ListOffersUseCase,
    UpdateOfferUseCase,
    DeleteOfferUseCase,
    PublishOfferUseCase,
    TrackOfferUseCase,
    GetAnalyticsUseCase,
    {
      provide: OFFERS_REPOSITORY,
      useClass: TypeOrmOffersRepository,
    },
  ],
  exports: [],
})
export class OffersModule {}
