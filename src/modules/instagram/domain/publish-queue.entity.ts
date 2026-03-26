import { PublishQueueStatus } from './publish-queue-status.enum';

export class PublishQueueEntity {
  readonly id: string;
  readonly offerId: string;
  readonly creationId: string | null;
  readonly status: PublishQueueStatus;
  readonly videoUrl: string | null;
  readonly caption: string | null;
  readonly errorLog: string | null;
  readonly attempts: number;
  readonly lastCheckedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: {
    id: string;
    offerId: string;
    creationId?: string | null;
    status?: PublishQueueStatus;
    videoUrl?: string | null;
    caption?: string | null;
    errorLog?: string | null;
    attempts?: number;
    lastCheckedAt?: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = props.id;
    this.offerId = props.offerId;
    this.creationId = props.creationId ?? null;
    this.status = props.status ?? PublishQueueStatus.PENDING_UPLOAD;
    this.videoUrl = props.videoUrl ?? null;
    this.caption = props.caption ?? null;
    this.errorLog = props.errorLog ?? null;
    this.attempts = props.attempts ?? 0;
    this.lastCheckedAt = props.lastCheckedAt ?? null;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }
}
