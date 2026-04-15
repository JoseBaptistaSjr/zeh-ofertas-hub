import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, NotFoundException, Param, ParseEnumPipe, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query, Redirect, UploadedFile, UseInterceptors } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CacheInterceptor, CacheTTL, CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { FileInterceptor } from '@nestjs/platform-express';
import { Public } from '../../../shared/decorators/public.decorator';
import { CreateOfferUseCase } from '../application/use-cases/create-offer.use-case';
import { ListOffersUseCase, ListOffersResult } from '../application/use-cases/list-offers.use-case';
import { UpdateOfferUseCase } from '../application/use-cases/update-offer.use-case';
import { DeleteOfferUseCase } from '../application/use-cases/delete-offer.use-case';
import { PublishOfferUseCase } from '../application/use-cases/publish-offer.use-case';
import { TrackOfferUseCase } from '../application/use-cases/track-offer.use-case';
import { GetAnalyticsUseCase, AnalyticsResult } from '../application/use-cases/get-analytics.use-case';
import { ImportOffersCsvUseCase, ImportCsvResult } from '../application/use-cases/import-offers-csv.use-case';
import { ImportShopeeOffersCsvUseCase } from '../application/use-cases/import-shopee-csv.use-case';
import { GetOfferByIdUseCase } from '../application/use-cases/get-offer-by-id.use-case';
import { CategorizeOfferUseCase } from '../application/use-cases/categorize-offer.use-case';
import { BulkDeleteOffersUseCase } from '../application/use-cases/bulk-delete-offers.use-case';
import { CleanupStaleOffersUseCase } from '../application/use-cases/cleanup-stale-offers.use-case';
import { MarkOfferPublishedUseCase } from '../application/use-cases/mark-offer-published.use-case';
import { RollbackImportUseCase, RollbackImportResult } from '../application/use-cases/rollback-import.use-case';
import { DuplicateOfferUseCase } from '../application/use-cases/duplicate-offer.use-case';
import { GetImportBatchesUseCase } from '../application/use-cases/get-import-batches.use-case';
import { ReportOfferUseCase } from '../application/use-cases/report-offer.use-case';
import type { Offer } from '../domain/offer.entity';
import { OfferCategory } from '../domain/offer-category.enum';
import { PublishTarget } from '../domain/offer-publish-target.enum';
import { CreateOfferDto } from '../application/dto/create-offer.dto';
import { ListOffersDto } from '../application/dto/list-offers.dto';
import { UpdateOfferDto } from '../application/dto/update-offer.dto';
import { BulkDeleteOffersDto } from '../application/dto/bulk-delete-offers.dto';
import { PublishReelDto } from '../application/dto/publish-reel.dto';
import { GeminiCaptionService } from '../../instagram/application/gemini-caption.service';
import { ReelsQueueService } from '../../instagram/application/reels-queue.service';

@Controller('offers')
export class OffersController {
  constructor(
    private readonly createOfferUseCase: CreateOfferUseCase,
    private readonly listOffersUseCase: ListOffersUseCase,
    private readonly updateOfferUseCase: UpdateOfferUseCase,
    private readonly deleteOfferUseCase: DeleteOfferUseCase,
    private readonly publishOfferUseCase: PublishOfferUseCase,
    private readonly trackOfferUseCase: TrackOfferUseCase,
    private readonly getAnalyticsUseCase: GetAnalyticsUseCase,
    private readonly importOffersCsvUseCase: ImportOffersCsvUseCase,
    private readonly importShopeeOffersCsvUseCase: ImportShopeeOffersCsvUseCase,
    private readonly categorizeOfferUseCase: CategorizeOfferUseCase,
    private readonly getOfferByIdUseCase: GetOfferByIdUseCase,
    private readonly bulkDeleteOffersUseCase: BulkDeleteOffersUseCase,
    private readonly cleanupStaleOffersUseCase: CleanupStaleOffersUseCase,
    private readonly markOfferPublishedUseCase: MarkOfferPublishedUseCase,
    private readonly rollbackImportUseCase: RollbackImportUseCase,
    private readonly duplicateOfferUseCase: DuplicateOfferUseCase,
    private readonly getImportBatchesUseCase: GetImportBatchesUseCase,
    private readonly reportOfferUseCase: ReportOfferUseCase,
    private readonly geminiCaptionService: GeminiCaptionService,
    private readonly reelsQueueService: ReelsQueueService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  private async clearOffersCache(): Promise<void> {
    try {
      await this.cacheManager.clear();
    } catch {
      // Silencioso — cache clear não deve quebrar a operação
    }
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateOfferDto) {
    const result = await this.createOfferUseCase.execute(dto);
    await this.clearOffersCache();
    return result;
  }

  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(CacheInterceptor)
  @CacheTTL(60000)
  async list(@Query() dto: ListOffersDto): Promise<ListOffersResult> {
    return this.listOffersUseCase.execute(dto);
  }

  @Get('batches')
  @HttpCode(HttpStatus.OK)
  async batches(): Promise<string[]> {
    return this.getImportBatchesUseCase.execute();
  }

  @Get('analytics')
  @HttpCode(HttpStatus.OK)
  async analytics(
    @Query('publishTarget', new ParseEnumPipe(PublishTarget, { optional: true })) publishTarget?: PublishTarget,
  ): Promise<AnalyticsResult> {
    return this.getAnalyticsUseCase.execute(publishTarget);
  }

  @Get('reel-status/:queueId')
  @HttpCode(HttpStatus.OK)
  async getReelStatus(
    @Param('queueId', ParseUUIDPipe) queueId: string,
  ): Promise<{ status: string; errorLog: string | null; updatedAt: Date | null; attempts: number }> {
    const entry = await this.reelsQueueService.getQueueStatus(queueId);

    if (!entry) {
      throw new NotFoundException(`Queue entry ${queueId} not found`);
    }

    return {
      status: entry.status,
      errorLog: entry.errorLog,
      updatedAt: entry.updatedAt,
      attempts: entry.attempts,
    };
  }

  @Post('import/csv')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file'))
  async importCsv(@UploadedFile() file: Express.Multer.File): Promise<ImportCsvResult> {
    const result = await this.importOffersCsvUseCase.execute(file.buffer);
    await this.clearOffersCache();
    return result;
  }

  @Post('cleanup')
  @HttpCode(HttpStatus.OK)
  async cleanup(
    @Query('hours', new ParseIntPipe({ optional: true })) hours = 72,
  ): Promise<{ deleted: number }> {
    const result = await this.cleanupStaleOffersUseCase.execute(hours);
    await this.clearOffersCache();
    return result;
  }

  @Post('bulk-delete')
  @HttpCode(HttpStatus.OK)
  async bulkDelete(@Body() dto: BulkDeleteOffersDto): Promise<{ deleted: number }> {
    const result = await this.bulkDeleteOffersUseCase.execute(dto.ids);
    await this.clearOffersCache();
    return result;
  }

  @Post('import/shopee-csv')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file'))
  async importShopeeCsv(@UploadedFile() file: Express.Multer.File): Promise<ImportCsvResult> {
    const result = await this.importShopeeOffersCsvUseCase.execute(file.buffer);
    await this.clearOffersCache();
    return result;
  }

  @Post('import/rollback')
  @HttpCode(HttpStatus.OK)
  async rollbackImport(): Promise<RollbackImportResult> {
    const result = await this.rollbackImportUseCase.execute();
    await this.clearOffersCache();
    return result;
  }

  @Post(':id/duplicate')
  @HttpCode(HttpStatus.CREATED)
  async duplicate(@Param('id', ParseUUIDPipe) id: string): Promise<Offer> {
    return this.duplicateOfferUseCase.execute(id);
  }

  @Public()
  @Post(':id/report')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  async reportOffer(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    await this.reportOfferUseCase.execute(id);
    return { message: 'Denúncia registrada' };
  }

  @Public()
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async findById(@Param('id', ParseUUIDPipe) id: string): Promise<Offer> {
    return this.getOfferByIdUseCase.execute(id);
  }

  @Post(':id/categorize')
  @HttpCode(HttpStatus.OK)
  async categorize(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ category: OfferCategory }> {
    return this.categorizeOfferUseCase.execute(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOfferDto,
  ): Promise<void> {
    await this.updateOfferUseCase.execute(id, dto);
    await this.clearOffersCache();
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.deleteOfferUseCase.execute(id);
    await this.clearOffersCache();
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.NO_CONTENT)
  async publish(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.publishOfferUseCase.execute(id);
  }

  @Post(':id/publish-reel')
  @HttpCode(HttpStatus.CREATED)
  async publishReel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishReelDto,
  ): Promise<{ message: string; queueId: string; generatedCaption: string }> {
    const offer = await this.getOfferByIdUseCase.execute(id);

    if (!offer.title) {
      throw new BadRequestException('Oferta sem título — impossível gerar legenda');
    }
    if (!offer.link) {
      throw new BadRequestException('Oferta sem link — impossível gerar legenda com link de afiliado');
    }

    const newPrice = Number(offer.discountedPrice) || 0;
    const oldPrice = Number(offer.originalPrice) || newPrice * 1.2;

    if (newPrice <= 0) {
      throw new BadRequestException('Oferta sem preço com desconto válido');
    }

    const generatedCaption = await this.geminiCaptionService.generateReelCaption(
      offer.title,
      oldPrice,
      newPrice,
      offer.link,
    );

    const queueId = await this.reelsQueueService.enqueueVideo(
      id,
      dto.videoUrl,
      generatedCaption,
    );

    return {
      message: 'Reel adicionado à fila com sucesso',
      queueId,
      generatedCaption,
    };
  }

  @Patch(':id/mark-published')
  @HttpCode(HttpStatus.OK)
  async markPublished(@Param('id', ParseUUIDPipe) id: string): Promise<Offer> {
    const result = await this.markOfferPublishedUseCase.execute(id);
    await this.clearOffersCache();
    return result;
  }

  @Public()
  @Get(':id/track')
  @Redirect()
  async track(@Param('id', ParseUUIDPipe) id: string) {
    const url = await this.trackOfferUseCase.execute(id);
    return { url, statusCode: 302 };
  }
}
