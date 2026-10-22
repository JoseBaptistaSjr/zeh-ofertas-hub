import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import type { Readable } from 'stream';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { IVideoStorage } from '../../domain/video-storage.interface';
import {
  findMissingEnv,
  IntegrationDisabledError,
} from '../../../../shared/integrations/integration-disabled.error';

const R2_ENV = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_PUBLIC_DOMAIN',
] as const;

@Injectable()
export class CloudflareR2VideoStorageService implements IVideoStorage {
  private readonly logger = new Logger(CloudflareR2VideoStorageService.name);
  private readonly s3: S3Client | null = null;
  private readonly bucketName: string = '';
  private readonly publicDomain: string = '';
  private readonly missingEnv: string[];

  constructor(
    private readonly config: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.missingEnv = findMissingEnv(config, R2_ENV);
    if (this.missingEnv.length > 0) {
      this.logger.warn(
        `Cloudflare R2 desligado (modo demo): defina ${this.missingEnv.join(', ')} para publicar Reels`,
      );
      return;
    }

    const accountId = config.getOrThrow<string>('R2_ACCOUNT_ID');
    const accessKeyId = config.getOrThrow<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = config.getOrThrow<string>('R2_SECRET_ACCESS_KEY');
    const bucketName = config.getOrThrow<string>('R2_BUCKET_NAME');
    const publicDomain = config.getOrThrow<string>('R2_PUBLIC_DOMAIN');

    this.bucketName = bucketName;
    this.publicDomain = publicDomain;

    this.s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
    });
  }

  get isEnabled(): boolean {
    return this.s3 !== null;
  }

  private client(): S3Client {
    if (!this.s3) {
      throw new IntegrationDisabledError('Cloudflare R2', this.missingEnv);
    }
    return this.s3;
  }

  async downloadAndStore(sourceUrl: string, filename: string): Promise<string> {
    const s3 = this.client();
    const safeFilename = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9-_]/g, '')}.mp4`;

    const response = await this.httpService.axiosRef.get<Readable>(sourceUrl, {
      responseType: 'stream',
      timeout: 120000,
      maxContentLength: 200 * 1024 * 1024,
      validateStatus: (s) => s === 200,
    });

    const upload = new Upload({
      client: s3,
      params: {
        Bucket: this.bucketName,
        Key: safeFilename,
        Body: response.data,
        ContentType: 'video/mp4',
      },
    });

    await upload.done();

    this.logger.log(`Uploaded to R2: ${safeFilename}`);

    return `${this.publicDomain}/${safeFilename}`;
  }

  async cleanup(publicUrl: string): Promise<void> {
    if (!this.s3) return;

    // A chave real tem timestamp e extensão (ver downloadAndStore): ela sai
    // da URL pública, nunca do nome lógico do arquivo
    const prefix = `${this.publicDomain}/`;
    if (!publicUrl.startsWith(prefix)) {
      this.logger.warn(
        `Not an R2 URL from this bucket, nothing deleted: ${publicUrl}`,
      );
      return;
    }
    const key = publicUrl.slice(prefix.length);

    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: this.bucketName,
          Key: key,
        }),
      );
      this.logger.log(`Deleted from R2: ${key}`);
    } catch {
      // Silencioso — arquivo pode já ter sido deletado
    }
  }

  getPublicPath(filename: string): string {
    return `${this.publicDomain}/${filename}`;
  }
}
