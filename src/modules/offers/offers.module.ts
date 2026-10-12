import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { ScheduleModule } from '@nestjs/schedule';
import { memoryStorage } from 'multer';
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
import { ImportOffersCsvUseCase } from './application/use-cases/import-offers-csv.use-case';
import { ImportShopeeOffersCsvUseCase } from './application/use-cases/import-shopee-csv.use-case';
import { GetOfferByIdUseCase } from './application/use-cases/get-offer-by-id.use-case';
import { CategorizeOfferUseCase } from './application/use-cases/categorize-offer.use-case';
import { BulkDeleteOffersUseCase } from './application/use-cases/bulk-delete-offers.use-case';
import { CleanupStaleOffersUseCase } from './application/use-cases/cleanup-stale-offers.use-case';
import { MarkOfferPublishedUseCase } from './application/use-cases/mark-offer-published.use-case';
import { RollbackImportUseCase } from './application/use-cases/rollback-import.use-case';
import { DuplicateOfferUseCase } from './application/use-cases/duplicate-offer.use-case';
import { GetImportBatchesUseCase } from './application/use-cases/get-import-batches.use-case';
import { ReportOfferUseCase } from './application/use-cases/report-offer.use-case';
import { OffersCleanupScheduler } from './infrastructure/scheduler/offers-cleanup.scheduler';
import { ImageValidationScheduler } from './infrastructure/scheduler/image-validation.scheduler';
import { GeminiCategorizationService } from './application/services/gemini-categorization.service';
import { OffersController } from './presentation/offers.controller';
import { InstagramModule } from '../instagram/instagram.module';

@Module({
  imports: [
    HttpModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([OfferSchema]),
    MulterModule.register({
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
    InstagramModule,
  ],
  controllers: [OffersController],
  providers: [
    CreateOfferUseCase,
    ListOffersUseCase,
    UpdateOfferUseCase,
    DeleteOfferUseCase,
    PublishOfferUseCase,
    TrackOfferUseCase,
    GetAnalyticsUseCase,
    ImportOffersCsvUseCase,
    ImportShopeeOffersCsvUseCase,
    GeminiCategorizationService,
    CategorizeOfferUseCase,
    GetOfferByIdUseCase,
    BulkDeleteOffersUseCase,
    CleanupStaleOffersUseCase,
    MarkOfferPublishedUseCase,
    RollbackImportUseCase,
    DuplicateOfferUseCase,
    GetImportBatchesUseCase,
    ReportOfferUseCase,
    OffersCleanupScheduler,
    ImageValidationScheduler,
    {
      provide: OFFERS_REPOSITORY,
      useClass: TypeOrmOffersRepository,
    },
  ],
  exports: [CreateOfferUseCase],
})
export class OffersModule {}
