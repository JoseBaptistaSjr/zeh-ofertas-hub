import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CleanupStaleOffersUseCase } from '../../application/use-cases/cleanup-stale-offers.use-case';

@Injectable()
export class OffersCleanupScheduler {
  private readonly logger = new Logger(OffersCleanupScheduler.name);

  constructor(
    private readonly cleanupStaleOffersUseCase: CleanupStaleOffersUseCase,
  ) {}

  @Cron('0 3 * * *')
  async runDailyCleanup(): Promise<void> {
    this.logger.log('Running daily stale offers cleanup...');
    const result = await this.cleanupStaleOffersUseCase.execute(72);
    this.logger.log(
      `Cleanup completed. Deleted ${result.deleted} stale offers.`,
    );
  }
}
