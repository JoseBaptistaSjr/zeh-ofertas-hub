import { DataSource } from 'typeorm';
import { ReelsQueueService } from './reels-queue.service';
import { PublishQueueStatus } from '../domain/publish-queue-status.enum';
import type { IVideoStorage } from '../domain/video-storage.interface';
import type { InstagramApiService } from '../infrastructure/api/instagram-api.service';

describe('ReelsQueueService', () => {
  const repo = {
    save: jest.fn((entry: object) =>
      Promise.resolve({ id: 'queue-1', ...entry }),
    ),
    findOne: jest.fn(),
    find: jest.fn(),
  };
  const dataSource = { getRepository: () => repo } as unknown as DataSource;
  const enabled = { isEnabled: true };

  const service = new ReelsQueueService(
    dataSource,
    enabled as unknown as InstagramApiService,
    enabled as unknown as IVideoStorage,
  );

  beforeEach(() => jest.clearAllMocks());

  it('should enqueue a new job waiting for upload, with the caption and no attempts', async () => {
    const id = await service.enqueueVideo(
      'offer-1',
      'https://origem.example/v.mp4',
      'Legenda',
    );

    expect(id).toBe('queue-1');
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        offerId: 'offer-1',
        videoUrl: 'https://origem.example/v.mp4',
        caption: 'Legenda',
        status: PublishQueueStatus.PENDING_UPLOAD,
        attempts: 0,
      }),
    );
  });

  it('should look up a job by id', async () => {
    repo.findOne.mockResolvedValue({ id: 'queue-1' });

    await expect(service.getQueueStatus('queue-1')).resolves.toEqual({
      id: 'queue-1',
    });
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'queue-1' } });
  });

  it('should list the jobs of an offer, newest first', async () => {
    repo.find.mockResolvedValue([]);

    await service.getQueueByOffer('offer-1');

    expect(repo.find).toHaveBeenCalledWith({
      where: { offerId: 'offer-1' },
      order: { createdAt: 'DESC' },
    });
  });
});
