import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval, Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { PublishQueueSchema } from '../infrastructure/persistence/publish-queue.schema';
import { PublishQueueStatus } from '../domain/publish-queue-status.enum';
import type { IVideoStorage } from '../domain/video-storage.interface';
import { VIDEO_STORAGE } from '../domain/video-storage.interface';
import { InstagramApiService } from '../infrastructure/api/instagram-api.service';

@Injectable()
export class PublishSchedulerService {
  private readonly logger = new Logger(PublishSchedulerService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly instagramApi: InstagramApiService,
    @Inject(VIDEO_STORAGE) private readonly videoStorage: IVideoStorage,
  ) {}

  @Interval(30000)
  async processQueue(): Promise<void> {
    // Modo demo: sem Instagram/R2 não há o que processar
    if (!this.instagramApi.isEnabled || !this.videoStorage.isEnabled) return;

    try {
      await this.processUploads();
      await this.processPublishing();
    } catch (err) {
      this.logger.error('Scheduler cycle failed', err);
    }
  }

  private async processUploads(): Promise<void> {
    const repo = this.dataSource.getRepository(PublishQueueSchema);

    const item = await repo.findOne({
      where: { status: PublishQueueStatus.PENDING_UPLOAD },
      order: { createdAt: 'ASC' },
    });
    if (!item) return;

    await repo.update(item.id, {
      status: PublishQueueStatus.UPLOADING,
      updatedAt: new Date(),
    });

    try {
      if (!item.videoUrl) {
        throw new Error('No video source URL in queue item');
      }

      const filename = `reel-${item.id}`;
      const publicUrl = await this.videoStorage.downloadAndStore(item.videoUrl, filename);

      const caption = item.caption ?? '';
      const creationId = await this.instagramApi.createReelContainer(publicUrl, caption);

      await repo.update(item.id, {
        creationId,
        status: PublishQueueStatus.PROCESSING_AT_META,
        videoUrl: publicUrl,
        attempts: 0,
        updatedAt: new Date(),
      });

      this.logger.log(`Reel container created: ${creationId} for queue ${item.id}`);
    } catch (err) {
      const errorLog = err instanceof Error ? err.message : String(err);
      this.logger.error(`Upload failed for queue ${item.id}: ${errorLog}`);

      await repo.update(item.id, {
        status: PublishQueueStatus.FAILED,
        errorLog,
        updatedAt: new Date(),
      });

      try {
        await this.videoStorage.cleanup(`reel-${item.id}`);
      } catch { /* ignora */ }
    }
  }

  private async processPublishing(): Promise<void> {
    const repo = this.dataSource.getRepository(PublishQueueSchema);

    const item = await repo.findOne({
      where: { status: PublishQueueStatus.PROCESSING_AT_META },
      order: { createdAt: 'ASC' },
    });
    if (!item || !item.creationId) return;

    try {
      const { statusCode, errorMessage } = await this.instagramApi.checkContainerStatus(
        item.creationId,
      );

      await repo.update(item.id, {
        lastCheckedAt: new Date(),
        attempts: (item.attempts ?? 0) + 1,
        updatedAt: new Date(),
      });

      if (statusCode === 'FINISHED') {
        const postId = await this.instagramApi.publishReel(item.creationId);

        await repo.update(item.id, {
          status: PublishQueueStatus.PUBLISHED,
          metaPostId: postId,
          updatedAt: new Date(),
        });

        this.logger.log(`Reel published! Post ID: ${postId}, Queue: ${item.id}`);

        try {
          await this.videoStorage.cleanup(`reel-${item.id}`);
        } catch { /* ignora */ }
      } else if (statusCode === 'IN_PROGRESS') {
        this.logger.debug(
          `Reel ${item.id} still processing at Meta (attempt ${item.attempts})`,
        );

        if ((item.attempts ?? 0) >= 60) {
          await repo.update(item.id, {
            status: PublishQueueStatus.FAILED,
            errorLog: 'Timeout: Meta processing exceeded 30 minutes',
            updatedAt: new Date(),
          });
          try { await this.videoStorage.cleanup(`reel-${item.id}`); } catch { /* ignora */ }
        }
      } else if (statusCode === 'ERROR' || statusCode === 'EXPIRED') {
        await repo.update(item.id, {
          status: PublishQueueStatus.FAILED,
          errorLog: `Meta status: ${statusCode}. ${errorMessage ?? ''}`,
          updatedAt: new Date(),
        });

        this.logger.error(`Reel failed at Meta: ${statusCode} for queue ${item.id}`);
        try { await this.videoStorage.cleanup(`reel-${item.id}`); } catch { /* ignora */ }
      }
    } catch (err) {
      const errorLog = err instanceof Error ? err.message : String(err);
      this.logger.error(`Publish check failed for queue ${item.id}: ${errorLog}`);
      // Não marca FAILED — pode ser erro de rede temporário.
      // O timeout de 60 tentativas cuida do caso de falha persistente.
    }
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async recoverStuckJobs(): Promise<void> {
    const repo = this.dataSource.getRepository(PublishQueueSchema);
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);

    try {
      const stuckUploading = await repo
        .createQueryBuilder()
        .update()
        .set({
          status: PublishQueueStatus.PENDING_UPLOAD,
          updatedAt: new Date(),
        })
        .where('status = :status', { status: PublishQueueStatus.UPLOADING })
        .andWhere('updated_at < :cutoff', { cutoff: fifteenMinutesAgo })
        .execute();

      if (stuckUploading.affected) {
        this.logger.warn(`Recovered ${stuckUploading.affected} stuck UPLOADING jobs`);
      }
    } catch (err) {
      this.logger.error('Stuck job recovery failed', err);
    }
  }
}
