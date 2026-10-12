import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);
  private readonly s3: S3Client | null = null;
  private readonly bucketName: string | null = null;
  private readonly r2Enabled: boolean = false;

  // Lista fixa (nunca vinda de input): os nomes entram direto no SQL.
  private readonly TABLES = [
    'users',
    'offers',
    'wishlist',
    'publish_queue',
    'app_config',
  ];

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {
    const accountId = config.get<string>('R2_ACCOUNT_ID');
    const accessKeyId = config.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('R2_SECRET_ACCESS_KEY');
    // Bucket PRÓPRIO e privado: o dump contém hashes de senha e push tokens.
    // Nunca reutilizar R2_BUCKET_NAME, que é servido publicamente (R2_PUBLIC_DOMAIN).
    const bucketName = config.get<string>('R2_BACKUP_BUCKET_NAME');
    const publicBucket = config.get<string>('R2_BUCKET_NAME');

    if (bucketName && bucketName === publicBucket) {
      this.logger.error(
        'R2_BACKUP_BUCKET_NAME is the public video bucket (R2_BUCKET_NAME) — backup disabled to avoid exposing the dump',
      );
      return;
    }

    if (accountId && accessKeyId && secretAccessKey && bucketName) {
      this.s3 = new S3Client({
        region: 'auto',
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId, secretAccessKey },
        forcePathStyle: true,
      });
      this.bucketName = bucketName;
      this.r2Enabled = true;
    } else {
      this.logger.warn(
        'R2 backup bucket not configured (R2_BACKUP_BUCKET_NAME) — backup will be skipped',
      );
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async scheduledBackup(): Promise<void> {
    this.logger.log('Scheduled backup triggered');
    await this.forceBackup();
  }

  async forceBackup(): Promise<{ key: string; tables: string[] }> {
    if (!this.r2Enabled || !this.s3 || !this.bucketName) {
      this.logger.warn('Backup skipped — R2 not configured');
      return { key: '', tables: [] };
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const key = `backups/backup-${timestamp}.json`;

    const dump: Record<string, unknown[]> = {};

    for (const table of this.TABLES) {
      try {
        const rows = await this.dataSource.query<unknown[]>(
          `SELECT * FROM ${table}`,
        );
        dump[table] = rows;
        this.logger.log(`Dumped table ${table}: ${rows.length} rows`);
      } catch (err) {
        this.logger.warn(
          `Could not dump table ${table}: ${(err as Error).message}`,
        );
        dump[table] = [];
      }
    }

    const body = JSON.stringify(dump, null, 2);

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: body,
        ContentType: 'application/json',
      }),
    );

    this.logger.log(`Backup uploaded to R2: ${key}`);

    return { key, tables: Object.keys(dump) };
  }
}
