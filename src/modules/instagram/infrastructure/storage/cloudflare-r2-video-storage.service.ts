import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { IVideoStorage } from '../../domain/video-storage.interface';

@Injectable()
export class CloudflareR2VideoStorageService implements IVideoStorage {
  private readonly logger = new Logger(CloudflareR2VideoStorageService.name);
  private readonly s3: S3Client;
  private readonly bucketName: string;
  private readonly publicDomain: string;

  constructor(
    private readonly config: ConfigService,
    private readonly httpService: HttpService,
  ) {
    const accountId       = config.get<string>('R2_ACCOUNT_ID');
    const accessKeyId     = config.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('R2_SECRET_ACCESS_KEY');
    const bucketName      = config.get<string>('R2_BUCKET_NAME');
    const publicDomain    = config.get<string>('R2_PUBLIC_DOMAIN');

    if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !publicDomain) {
      throw new Error(
        'Missing Cloudflare R2 configuration. Ensure R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, ' +
        'R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_DOMAIN are defined in .env',
      );
    }

    this.bucketName   = bucketName;
    this.publicDomain = publicDomain;

    this.s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
    });
  }

  async downloadAndStore(sourceUrl: string, filename: string): Promise<string> {
    const safeFilename = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9-_]/g, '')}.mp4`;

    const response = await this.httpService.axiosRef.get(sourceUrl, {
      responseType: 'stream',
      timeout: 120000,
      maxContentLength: 200 * 1024 * 1024,
      validateStatus: (s) => s === 200,
    });

    const upload = new Upload({
      client: this.s3,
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

  async cleanup(filename: string): Promise<void> {
    try {
      await this.s3.send(new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: filename,
      }));
      this.logger.log(`Deleted from R2: ${filename}`);
    } catch {
      // Silencioso — arquivo pode já ter sido deletado
    }
  }

  getPublicPath(filename: string): string {
    return `${this.publicDomain}/${filename}`;
  }
}
