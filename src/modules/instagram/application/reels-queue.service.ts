import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PublishQueueSchema } from '../infrastructure/persistence/publish-queue.schema';
import { PublishQueueEntity } from '../domain/publish-queue.entity';
import { PublishQueueStatus } from '../domain/publish-queue-status.enum';
import { VIDEO_STORAGE } from '../domain/video-storage.interface';
import type { IVideoStorage } from '../domain/video-storage.interface';
import { InstagramApiService } from '../infrastructure/api/instagram-api.service';
import { IntegrationDisabledError } from '../../../shared/integrations/integration-disabled.error';

@Injectable()
export class ReelsQueueService {
  private readonly logger = new Logger(ReelsQueueService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly instagramApi: InstagramApiService,
    @Inject(VIDEO_STORAGE) private readonly videoStorage: IVideoStorage,
  ) {}

  /** Publicar Reels exige Instagram e storage de vídeo configurados. */
  isPublishingEnabled(): boolean {
    return this.instagramApi.isEnabled && this.videoStorage.isEnabled;
  }

  assertPublishingEnabled(): void {
    if (!this.isPublishingEnabled()) {
      throw new IntegrationDisabledError('Instagram + Cloudflare R2 (Reels)', [
        'INSTAGRAM_ACCOUNT_ID',
        'META_ACCESS_TOKEN',
        'R2_*',
      ]);
    }
  }

  async enqueueVideo(
    offerId: string,
    videoUrl: string,
    caption: string,
  ): Promise<string> {
    // Não enfileira o que nunca seria publicado
    this.assertPublishingEnabled();

    const repo = this.dataSource.getRepository(PublishQueueSchema);

    const entry = await repo.save({
      offerId,
      videoUrl,
      caption,
      status: PublishQueueStatus.PENDING_UPLOAD,
      attempts: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.logger.log(
      `Enqueued reel for offer ${offerId}, queue ID: ${entry.id}`,
    );
    return entry.id;
  }

  async getQueueStatus(queueId: string): Promise<PublishQueueEntity | null> {
    const repo = this.dataSource.getRepository(PublishQueueSchema);
    return repo.findOne({ where: { id: queueId } });
  }

  async getQueueByOffer(offerId: string): Promise<PublishQueueEntity[]> {
    const repo = this.dataSource.getRepository(PublishQueueSchema);
    return repo.find({
      where: { offerId },
      order: { createdAt: 'DESC' },
    });
  }
}
