import { PublishQueueStatus } from './publish-queue-status.enum';

export class PublishQueueEntity {
  readonly id: string;
  readonly offerId: string;
  readonly videoUrl: string;
  readonly localFilename: string | null;
  readonly status: PublishQueueStatus;
  readonly errorMessage: string | null;
  readonly scheduledAt: Date | null;
  readonly publishedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: {
    id: string;
    offerId: string;
    videoUrl: string;
    localFilename?: string | null;
    status?: PublishQueueStatus;
    errorMessage?: string | null;
    scheduledAt?: Date | null;
    publishedAt?: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = props.id;
    this.offerId = props.offerId;
    this.videoUrl = props.videoUrl;
    this.localFilename = props.localFilename ?? null;
    this.status = props.status ?? PublishQueueStatus.PENDING;
    this.errorMessage = props.errorMessage ?? null;
    this.scheduledAt = props.scheduledAt ?? null;
    this.publishedAt = props.publishedAt ?? null;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }
}
