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
    videoUrl: {
      name: 'video_url',
      type: 'text',
      nullable: false,
    },
    localFilename: {
      name: 'local_filename',
      type: 'varchar',
      length: 255,
      nullable: true,
    },
    status: {
      type: 'enum',
      enum: PublishQueueStatus,
      default: PublishQueueStatus.PENDING,
      nullable: false,
    },
    errorMessage: {
      name: 'error_message',
      type: 'text',
      nullable: true,
    },
    scheduledAt: {
      name: 'scheduled_at',
      type: 'timestamptz',
      nullable: true,
    },
    publishedAt: {
      name: 'published_at',
      type: 'timestamptz',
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
  relations: {
    // FK para offers — sem eager loading na entidade de fila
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
