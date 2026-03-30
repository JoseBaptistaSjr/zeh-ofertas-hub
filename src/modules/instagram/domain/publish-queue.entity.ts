import { PublishQueueStatus } from './publish-queue-status.enum';

export class PublishQueueEntity {
  id: string;
  offerId: string;
  creationId: string | null;
  status: PublishQueueStatus;
  videoUrl: string | null;
  caption: string | null;
  errorLog: string | null;
  attempts: number;
  lastCheckedAt: Date | null;
  metaPostId: string | null;
  createdAt: Date;
  updatedAt: Date;

  constructor(props?: {
    id: string;
    offerId: string;
    creationId?: string | null;
    status?: PublishQueueStatus;
    videoUrl?: string | null;
    caption?: string | null;
    errorLog?: string | null;
    attempts?: number;
    lastCheckedAt?: Date | null;
    metaPostId?: string | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    if (props) {
      this.id = props.id;
      this.offerId = props.offerId;
      this.creationId = props.creationId ?? null;
      this.status = props.status ?? PublishQueueStatus.PENDING_UPLOAD;
      this.videoUrl = props.videoUrl ?? null;
      this.caption = props.caption ?? null;
      this.errorLog = props.errorLog ?? null;
      this.attempts = props.attempts ?? 0;
      this.lastCheckedAt = props.lastCheckedAt ?? null;
      this.metaPostId = props.metaPostId ?? null;
      this.createdAt = props.createdAt ?? new Date();
      this.updatedAt = props.updatedAt ?? new Date();
    }
  }
}
