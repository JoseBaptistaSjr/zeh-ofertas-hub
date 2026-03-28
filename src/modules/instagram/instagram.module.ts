import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PublishQueueSchema } from './infrastructure/persistence/publish-queue.schema';
import { CloudflareR2VideoStorageService } from './infrastructure/storage/cloudflare-r2-video-storage.service';
import { LocalVideoStorageService } from './infrastructure/storage/local-video-storage.service';
import { InstagramApiService } from './infrastructure/api/instagram-api.service';
import { PublishSchedulerService } from './application/publish-scheduler.service';
import { GeminiCaptionService } from './application/gemini-caption.service';
import { ReelsQueueService } from './application/reels-queue.service';
import { VIDEO_STORAGE } from './domain/video-storage.interface';

@Module({
  imports: [
    HttpModule,
    TypeOrmModule.forFeature([PublishQueueSchema]),
  ],
  providers: [
    {
      provide: VIDEO_STORAGE,
      useClass: CloudflareR2VideoStorageService,
    },
    CloudflareR2VideoStorageService,
    LocalVideoStorageService,
    InstagramApiService,
    PublishSchedulerService,
    GeminiCaptionService,
    ReelsQueueService,
  ],
  exports: [
    VIDEO_STORAGE,
    CloudflareR2VideoStorageService,
    InstagramApiService,
    GeminiCaptionService,
    ReelsQueueService,
  ],
})
export class InstagramModule {}
