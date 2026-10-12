import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval, Cron, CronExpression } from '@nestjs/schedule';
import { DataSource, LessThan } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { PublishQueueSchema } from '../infrastructure/persistence/publish-queue.schema';
import { PublishQueueStatus } from '../domain/publish-queue-status.enum';
import type { IVideoStorage } from '../domain/video-storage.interface';
import { VIDEO_STORAGE } from '../domain/video-storage.interface';
import { InstagramApiService } from '../infrastructure/api/instagram-api.service';

/** Consultas de status à Meta (a cada 30 s ≈ 30 min) antes de desistir. */
const MAX_STATUS_CHECKS = 60;
/** Upload parado há mais que isso é considerado interrompido. */
const STUCK_UPLOAD_MS = 15 * 60 * 1000;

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

    // URL pública devolvida pelo storage: é dela que sai a chave para limpar
    let storedUrl: string | null = null;

    try {
      if (!item.videoUrl) {
        throw new Error('No video source URL in queue item');
      }

      const filename = `reel-${item.id}`;
      storedUrl = await this.videoStorage.downloadAndStore(
        item.videoUrl,
        filename,
      );

      const caption = item.caption ?? '';
      const creationId = await this.instagramApi.createReelContainer(
        storedUrl,
        caption,
      );

      await repo.update(item.id, {
        creationId,
        status: PublishQueueStatus.PROCESSING_AT_META,
        videoUrl: storedUrl,
        attempts: 0,
        updatedAt: new Date(),
      });

      this.logger.log(
        `Reel container created: ${creationId} for queue ${item.id}`,
      );
    } catch (err) {
      const errorLog = err instanceof Error ? err.message : String(err);
      this.logger.error(`Upload failed for queue ${item.id}: ${errorLog}`);

      await repo.update(item.id, {
        status: PublishQueueStatus.FAILED,
        errorLog,
        updatedAt: new Date(),
      });

      // Só há o que limpar se o vídeo chegou a ser armazenado
      await this.discardVideo(storedUrl);
    }
  }

  private async processPublishing(): Promise<void> {
    const repo = this.dataSource.getRepository(PublishQueueSchema);

    const item = await repo.findOne({
      where: { status: PublishQueueStatus.PROCESSING_AT_META },
      order: { createdAt: 'ASC' },
    });
    if (!item || !item.creationId) return;

    // Toda consulta conta, inclusive as que falham: sem isso, um erro
    // persistente na Meta deixaria o job preso para sempre.
    const attempts = (item.attempts ?? 0) + 1;
    let status: { statusCode: string; errorMessage?: string } | null = null;

    try {
      status = await this.instagramApi.checkContainerStatus(item.creationId);
    } catch (err) {
      const errorLog = err instanceof Error ? err.message : String(err);
      // Pode ser erro de rede temporário: não falha o job agora
      this.logger.error(
        `Publish check failed for queue ${item.id}: ${errorLog}`,
      );
    }

    await repo.update(item.id, {
      lastCheckedAt: new Date(),
      attempts,
      updatedAt: new Date(),
    });

    if (status?.statusCode === 'FINISHED') {
      try {
        const postId = await this.instagramApi.publishReel(item.creationId);

        await repo.update(item.id, {
          status: PublishQueueStatus.PUBLISHED,
          metaPostId: postId,
          updatedAt: new Date(),
        });

        this.logger.log(
          `Reel published! Post ID: ${postId}, Queue: ${item.id}`,
        );
        await this.discardVideo(item.videoUrl);
        return;
      } catch (err) {
        // O container segue FINISHED na Meta: a próxima rodada tenta publicar de novo
        const errorLog = err instanceof Error ? err.message : String(err);
        this.logger.error(`Publish failed for queue ${item.id}: ${errorLog}`);
      }
    }

    if (status?.statusCode === 'ERROR' || status?.statusCode === 'EXPIRED') {
      await this.failJob(
        item.id,
        item.videoUrl,
        `Meta status: ${status.statusCode}. ${status.errorMessage ?? ''}`,
      );
      this.logger.error(
        `Reel failed at Meta: ${status.statusCode} for queue ${item.id}`,
      );
      return;
    }

    if (attempts >= MAX_STATUS_CHECKS) {
      await this.failJob(
        item.id,
        item.videoUrl,
        `Timeout: Meta did not finish processing after ${MAX_STATUS_CHECKS} checks (~30 minutes)`,
      );
      return;
    }

    this.logger.debug(
      `Reel ${item.id} still processing at Meta (check ${attempts}/${MAX_STATUS_CHECKS})`,
    );
  }

  private async failJob(
    id: string,
    videoUrl: string | null,
    errorLog: string,
  ): Promise<void> {
    const repo = this.dataSource.getRepository(PublishQueueSchema);
    await repo.update(id, {
      status: PublishQueueStatus.FAILED,
      errorLog,
      updatedAt: new Date(),
    });
    await this.discardVideo(videoUrl);
  }

  /** Remove o vídeo temporário do storage; falha de limpeza nunca derruba o job. */
  private async discardVideo(storedUrl: string | null): Promise<void> {
    if (!storedUrl) return;
    try {
      await this.videoStorage.cleanup(storedUrl);
    } catch (err) {
      this.logger.warn(
        `Could not delete temporary video ${storedUrl}: ${String(err)}`,
      );
    }
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async recoverStuckJobs(): Promise<void> {
    const repo = this.dataSource.getRepository(PublishQueueSchema);
    const cutoff = new Date(Date.now() - STUCK_UPLOAD_MS);

    try {
      // Upload interrompido (ex.: restart no meio): volta para a fila
      const result = await repo.update(
        { status: PublishQueueStatus.UPLOADING, updatedAt: LessThan(cutoff) },
        { status: PublishQueueStatus.PENDING_UPLOAD, updatedAt: new Date() },
      );

      if (result.affected) {
        this.logger.warn(`Recovered ${result.affected} stuck UPLOADING jobs`);
      }
    } catch (err) {
      this.logger.error('Stuck job recovery failed', err);
    }
  }
}
