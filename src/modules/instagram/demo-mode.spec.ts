import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { DataSource } from 'typeorm';
import { InstagramApiService } from './infrastructure/api/instagram-api.service';
import { CloudflareR2VideoStorageService } from './infrastructure/storage/cloudflare-r2-video-storage.service';
import { GeminiCaptionService } from './application/gemini-caption.service';
import { ReelsQueueService } from './application/reels-queue.service';
import { IntegrationDisabledError } from '../../shared/integrations/integration-disabled.error';

/** Integrações do Instagram sem nenhuma variável configurada (modo demo). */
describe('Instagram integrations in demo mode', () => {
  const emptyConfig = {
    get: jest.fn((_key: string, fallback?: string) => fallback),
    getOrThrow: jest.fn(() => {
      throw new Error('should not be read in demo mode');
    }),
  } as unknown as ConfigService;
  const http = {
    post: jest.fn(),
    axiosRef: { get: jest.fn(), post: jest.fn() },
  };
  const httpService = http as unknown as HttpService;

  beforeEach(() => jest.clearAllMocks());

  it('should construct every service without throwing', () => {
    expect(
      () => new InstagramApiService(httpService, emptyConfig),
    ).not.toThrow();
    expect(
      () => new CloudflareR2VideoStorageService(emptyConfig, httpService),
    ).not.toThrow();
    expect(
      () => new GeminiCaptionService(httpService, emptyConfig),
    ).not.toThrow();
  });

  it('should report the Instagram API as disabled and refuse calls without hitting Meta', async () => {
    const api = new InstagramApiService(httpService, emptyConfig);

    expect(api.isEnabled).toBe(false);
    await expect(api.replyToComment('c1', 'oi')).rejects.toThrow(
      IntegrationDisabledError,
    );
    await expect(
      api.createReelContainer('https://x/v.mp4', 'legenda'),
    ).rejects.toThrow(IntegrationDisabledError);
    expect(http.axiosRef.post).not.toHaveBeenCalled();
  });

  it('should report R2 as disabled and refuse uploads without downloading the video', async () => {
    const storage = new CloudflareR2VideoStorageService(
      emptyConfig,
      httpService,
    );

    expect(storage.isEnabled).toBe(false);
    await expect(
      storage.downloadAndStore('https://x/v.mp4', 'video'),
    ).rejects.toThrow(IntegrationDisabledError);
    expect(http.axiosRef.get).not.toHaveBeenCalled();
    await expect(storage.cleanup('qualquer.mp4')).resolves.toBeUndefined();
  });

  it('should use the fallback caption without calling Gemini', async () => {
    const caption = await new GeminiCaptionService(
      httpService,
      emptyConfig,
    ).generateReelCaption(
      'Fone Bluetooth',
      149.9,
      99.9,
      'https://shopee.com.br/fone',
    );

    expect(caption).toContain('https://shopee.com.br/fone');
    expect(http.post).not.toHaveBeenCalled();
    expect(http.axiosRef.post).not.toHaveBeenCalled();
  });

  it('should refuse to enqueue a Reel that could never be published', async () => {
    const repo = { save: jest.fn() };
    const dataSource = { getRepository: () => repo } as unknown as DataSource;
    const queue = new ReelsQueueService(
      dataSource,
      new InstagramApiService(httpService, emptyConfig),
      new CloudflareR2VideoStorageService(emptyConfig, httpService),
    );

    expect(queue.isPublishingEnabled()).toBe(false);
    await expect(
      queue.enqueueVideo('offer-1', 'https://x/v.mp4', 'legenda'),
    ).rejects.toThrow(IntegrationDisabledError);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
