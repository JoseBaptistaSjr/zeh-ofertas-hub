import { EntitySchema } from 'typeorm';
import { PublishQueueEntity } from '../../domain/publish-queue.entity';
import { PublishQueueStatus } from '../../domain/publish-queue-status.enum';

export const PublishQueueSchema = new EntitySchema<PublishQueueEntity>({
  name: 'PublishQueueEntity',
  tableName: 'publish_queue',
  target: PublishQueueEntity,
  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
    },
    offerId: {
      name: 'offer_id',
      type: 'uuid',
      nullable: false,
    },
    creationId: {
      name: 'creation_id',
      type: 'varchar',
      length: 255,
      nullable: true,
    },
    status: {
      type: 'varchar',
      length: 30,
      default: PublishQueueStatus.PENDING_UPLOAD,
      nullable: false,
    },
    videoUrl: {
      name: 'video_url',
      type: 'text',
      nullable: true,
    },
    caption: {
      type: 'text',
      nullable: true,
    },
    errorLog: {
      name: 'error_log',
      type: 'text',
      nullable: true,
    },
    attempts: {
      type: 'int',
      default: 0,
      nullable: false,
    },
    lastCheckedAt: {
      name: 'last_checked_at',
      type: 'timestamptz',
      nullable: true,
    },
    metaPostId: {
      name: 'meta_post_id',
      type: 'varchar',
      length: 255,
      nullable: true,
    },
    createdAt: {
      name: 'created_at',
      type: 'timestamptz',
      createDate: true,
    },
    updatedAt: {
      name: 'updated_at',
      type: 'timestamptz',
      updateDate: true,
    },
  },
  indices: [
    {
      name: 'IDX_publish_queue_offer_id',
      columns: ['offerId'],
    },
    {
      name: 'IDX_publish_queue_status',
      columns: ['status'],
    },
  ],
});
