import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { CloudflareR2VideoStorageService } from './cloudflare-r2-video-storage.service';

const send = jest.fn().mockResolvedValue({});
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({ send })),
  DeleteObjectCommand: jest
    .fn()
    .mockImplementation((input: unknown) => ({ input })),
}));

describe('CloudflareR2VideoStorageService.cleanup', () => {
  const env: Record<string, string> = {
    R2_ACCOUNT_ID: 'account',
    R2_ACCESS_KEY_ID: 'key',
    R2_SECRET_ACCESS_KEY: 'secret',
    R2_BUCKET_NAME: 'zeh-ofertas-reels',
    R2_PUBLIC_DOMAIN: 'https://pub-test.r2.dev',
  };
  const config = {
    get: (key: string) => env[key],
    getOrThrow: (key: string) => env[key],
  } as unknown as ConfigService;

  let storage: CloudflareR2VideoStorageService;

  beforeEach(() => {
    jest.clearAllMocks();
    storage = new CloudflareR2VideoStorageService(config, {} as HttpService);
  });

  it('should delete the real object key, taken from the public URL', async () => {
    await storage.cleanup('https://pub-test.r2.dev/1791000000000-reel-q1.mp4');

    expect(DeleteObjectCommand).toHaveBeenCalledWith({
      Bucket: 'zeh-ofertas-reels',
      Key: '1791000000000-reel-q1.mp4',
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('should not delete anything for a URL outside this bucket', async () => {
    await storage.cleanup(
      'https://outro-dominio.com/1791000000000-reel-q1.mp4',
    );

    expect(send).not.toHaveBeenCalled();
  });
});
