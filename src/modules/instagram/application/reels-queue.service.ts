import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PublishQueueSchema } from '../infrastructure/persistence/publish-queue.schema';
import { PublishQueueEntity } from '../domain/publish-queue.entity';
import { PublishQueueStatus } from '../domain/publish-queue-status.enum';

@Injectable()
export class ReelsQueueService {
  private readonly logger = new Logger(ReelsQueueService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async enqueueVideo(
    offerId: string,
    videoUrl: string,
    caption: string,
  ): Promise<string> {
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

    this.logger.log(`Enqueued reel for offer ${offerId}, queue ID: ${entry.id}`);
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
