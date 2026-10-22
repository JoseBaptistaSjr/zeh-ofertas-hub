import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PublishQueueSchema } from './infrastructure/persistence/publish-queue.schema';
import { CloudflareR2VideoStorageService } from './infrastructure/storage/cloudflare-r2-video-storage.service';
import { InstagramApiService } from './infrastructure/api/instagram-api.service';
import { PublishSchedulerService } from './application/publish-scheduler.service';
import { GeminiCaptionService } from './application/gemini-caption.service';
import { ReelsQueueService } from './application/reels-queue.service';
import { VIDEO_STORAGE } from './domain/video-storage.interface';
import { WebhooksController } from './presentation/webhooks.controller';
import { AutoPublishController } from './presentation/auto-publish.controller';
import { CommentReplyService } from './application/comment-reply.service';
import { AutoPublishService } from './application/auto-publish.service';
import { TokenManagerService } from './application/token-manager.service';

@Module({
  imports: [HttpModule, TypeOrmModule.forFeature([PublishQueueSchema])],
  controllers: [WebhooksController, AutoPublishController],
  providers: [
    // useExisting: a mesma instância atende pelo token e pela classe
    // (useClass criava um segundo cliente S3). Strategy alternativa:
    // LocalVideoStorageService (disco local) — troque aqui e registre-o
    // como provider; ele cria a pasta temp-reels ao ser instanciado.
    {
      provide: VIDEO_STORAGE,
      useExisting: CloudflareR2VideoStorageService,
    },
    CloudflareR2VideoStorageService,
    InstagramApiService,
    PublishSchedulerService,
    GeminiCaptionService,
    ReelsQueueService,
    CommentReplyService,
    AutoPublishService,
    TokenManagerService,
  ],
  exports: [
    VIDEO_STORAGE,
    CloudflareR2VideoStorageService,
    InstagramApiService,
    GeminiCaptionService,
    ReelsQueueService,
    AutoPublishService,
  ],
})
export class InstagramModule {}
