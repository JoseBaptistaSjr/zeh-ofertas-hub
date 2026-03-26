import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ConfigModule, ConfigService } from '@nestjs/config';
import * as path from 'path';
import { PublishQueueSchema } from './infrastructure/persistence/publish-queue.schema';
import { LocalVideoStorageService } from './infrastructure/storage/local-video-storage.service';
import { VIDEO_STORAGE } from './domain/video-storage.interface';

@Module({
  imports: [
    TypeOrmModule.forFeature([PublishQueueSchema]),
    ServeStaticModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          rootPath: path.resolve(
            process.cwd(),
            config.get<string>('TEMP_REELS_DIR', 'temp-reels'),
          ),
          serveRoot: '/temp-reels',
          serveStaticOptions: {
            index: false,
          },
        },
      ],
    }),
  ],
  providers: [
    {
      provide: VIDEO_STORAGE,
      useClass: LocalVideoStorageService,
    },
    LocalVideoStorageService,
  ],
  exports: [VIDEO_STORAGE, LocalVideoStorageService],
})
export class InstagramModule {}
