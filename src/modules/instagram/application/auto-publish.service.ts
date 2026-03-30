import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class AutoPublishService {
  private readonly logger = new Logger(AutoPublishService.name);

  @Cron(CronExpression.EVERY_30_SECONDS)
  handleCron(): void {
    this.logger.debug('Heartbeat do Maestro: O Cronjob está vivo e rodando!');
  }
}
