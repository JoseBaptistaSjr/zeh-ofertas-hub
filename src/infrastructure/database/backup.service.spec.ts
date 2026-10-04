import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { BackupService } from './backup.service';

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest
    .fn()
    .mockImplementation(() => ({ send: jest.fn().mockResolvedValue({}) })),
  PutObjectCommand: jest
    .fn()
    .mockImplementation((input: unknown) => ({ input })),
}));

const R2_CREDENTIALS = {
  R2_ACCOUNT_ID: 'account',
  R2_ACCESS_KEY_ID: 'key',
  R2_SECRET_ACCESS_KEY: 'secret',
};

describe('BackupService', () => {
  const dataSource = { query: jest.fn().mockResolvedValue([{ id: 1 }]) };

  function serviceWith(env: Record<string, string>): BackupService {
    const config = { get: jest.fn((key: string) => env[key]) };
    return new BackupService(
      dataSource as unknown as DataSource,
      config as unknown as ConfigService,
    );
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should upload to the dedicated backup bucket, never the public video bucket', async () => {
    const service = serviceWith({
      ...R2_CREDENTIALS,
      R2_BUCKET_NAME: 'zeh-ofertas-reels',
      R2_BACKUP_BUCKET_NAME: 'zeh-ofertas-backups',
    });

    await service.forceBackup();

    expect(PutObjectCommand).toHaveBeenCalledWith(
      expect.objectContaining({ Bucket: 'zeh-ofertas-backups' }),
    );
  });

  it('should skip the backup when only the public video bucket is configured', async () => {
    const service = serviceWith({
      ...R2_CREDENTIALS,
      R2_BUCKET_NAME: 'zeh-ofertas-reels',
    });

    const result = await service.forceBackup();

    expect(result).toEqual({ key: '', tables: [] });
    expect(S3Client).not.toHaveBeenCalled();
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('should refuse to back up into the public video bucket even if configured that way', async () => {
    const service = serviceWith({
      ...R2_CREDENTIALS,
      R2_BUCKET_NAME: 'zeh-ofertas-reels',
      R2_BACKUP_BUCKET_NAME: 'zeh-ofertas-reels',
    });

    const result = await service.forceBackup();

    expect(result).toEqual({ key: '', tables: [] });
    expect(PutObjectCommand).not.toHaveBeenCalled();
  });

  it('should dump every table, including wishlist', async () => {
    const service = serviceWith({
      ...R2_CREDENTIALS,
      R2_BACKUP_BUCKET_NAME: 'zeh-ofertas-backups',
    });

    const result = await service.forceBackup();

    expect(result.tables).toEqual([
      'users',
      'offers',
      'wishlist',
      'publish_queue',
      'app_config',
    ]);
    expect(dataSource.query).toHaveBeenCalledWith('SELECT * FROM wishlist');
  });
});
