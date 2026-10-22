import { DataSource, FindOperator } from 'typeorm';
import { PublishSchedulerService } from './publish-scheduler.service';
import { PublishQueueStatus } from '../domain/publish-queue-status.enum';
import type { IVideoStorage } from '../domain/video-storage.interface';
import type { InstagramApiService } from '../infrastructure/api/instagram-api.service';

const R2_URL = 'https://pub-test.r2.dev/1791000000000-reel-q1.mp4';

interface IQueueRow {
  id: string;
  status: PublishQueueStatus;
  videoUrl: string | null;
  caption: string | null;
  creationId: string | null;
  attempts: number;
}

function row(overrides: Partial<IQueueRow>): IQueueRow {
  return {
    id: 'q1',
    status: PublishQueueStatus.PENDING_UPLOAD,
    videoUrl: 'https://origem.example/video.mp4',
    caption: 'Legenda',
    creationId: null,
    attempts: 0,
    ...overrides,
  };
}

describe('PublishSchedulerService', () => {
  let rows: Partial<Record<PublishQueueStatus, IQueueRow>>;
  let repo: { findOne: jest.Mock; update: jest.Mock };
  let instagramApi: {
    isEnabled: boolean;
    createReelContainer: jest.Mock;
    checkContainerStatus: jest.Mock;
    publishReel: jest.Mock;
  };
  let videoStorage: {
    isEnabled: boolean;
    downloadAndStore: jest.Mock;
    cleanup: jest.Mock;
    getPublicPath: jest.Mock;
  };
  let scheduler: PublishSchedulerService;

  // A fila devolve o primeiro item com o status pedido (como o findOne real)
  function queueWith(...items: IQueueRow[]): void {
    rows = {};
    for (const item of items) rows[item.status] = item;
  }

  /** Todos os patches aplicados ao item, em ordem. */
  const updatesOf = (id = 'q1') =>
    repo.update.mock.calls
      .filter(([where]) => where === id)
      .map(([, patch]) => patch as Record<string, unknown>);
  const lastUpdate = (id = 'q1') => updatesOf(id).at(-1) ?? {};

  beforeEach(() => {
    rows = {};
    repo = {
      findOne: jest.fn(({ where }: { where: { status: PublishQueueStatus } }) =>
        Promise.resolve(rows[where.status] ?? null),
      ),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    instagramApi = {
      isEnabled: true,
      createReelContainer: jest.fn().mockResolvedValue('creation-1'),
      checkContainerStatus: jest.fn(),
      publishReel: jest.fn().mockResolvedValue('post-1'),
    };
    videoStorage = {
      isEnabled: true,
      downloadAndStore: jest.fn().mockResolvedValue(R2_URL),
      cleanup: jest.fn().mockResolvedValue(undefined),
      getPublicPath: jest.fn(),
    };
    const dataSource = { getRepository: () => repo } as unknown as DataSource;
    scheduler = new PublishSchedulerService(
      dataSource,
      instagramApi as unknown as InstagramApiService,
      videoStorage as unknown as IVideoStorage,
    );
  });

  it('should do nothing when Instagram or the video storage is disabled (demo mode)', async () => {
    instagramApi.isEnabled = false;
    queueWith(row({}));

    await scheduler.processQueue();

    expect(repo.findOne).not.toHaveBeenCalled();
  });

  describe('upload', () => {
    it('should upload the video, create the Meta container and move to PROCESSING_AT_META', async () => {
      queueWith(row({}));

      await scheduler.processQueue();

      expect(updatesOf()[0]).toMatchObject({
        status: PublishQueueStatus.UPLOADING,
      });
      expect(videoStorage.downloadAndStore).toHaveBeenCalledWith(
        'https://origem.example/video.mp4',
        'reel-q1',
      );
      expect(instagramApi.createReelContainer).toHaveBeenCalledWith(
        R2_URL,
        'Legenda',
      );
      expect(lastUpdate()).toMatchObject({
        status: PublishQueueStatus.PROCESSING_AT_META,
        creationId: 'creation-1',
        videoUrl: R2_URL,
        attempts: 0,
      });
    });

    it('should fail the job when it has no source video', async () => {
      queueWith(row({ videoUrl: null }));

      await scheduler.processQueue();

      expect(videoStorage.downloadAndStore).not.toHaveBeenCalled();
      expect(lastUpdate()).toMatchObject({
        status: PublishQueueStatus.FAILED,
        errorLog: 'No video source URL in queue item',
      });
    });

    it('should delete the uploaded video when the Meta container cannot be created', async () => {
      queueWith(row({}));
      instagramApi.createReelContainer.mockRejectedValue(new Error('Meta 400'));

      await scheduler.processQueue();

      expect(lastUpdate()).toMatchObject({
        status: PublishQueueStatus.FAILED,
        errorLog: 'Meta 400',
      });
      // A chave real do arquivo vem da URL devolvida pelo storage
      expect(videoStorage.cleanup).toHaveBeenCalledWith(R2_URL);
    });

    it('should not try to delete anything when the download itself failed', async () => {
      queueWith(row({}));
      videoStorage.downloadAndStore.mockRejectedValue(
        new Error('404 na origem'),
      );

      await scheduler.processQueue();

      expect(lastUpdate()).toMatchObject({ status: PublishQueueStatus.FAILED });
      expect(videoStorage.cleanup).not.toHaveBeenCalled();
    });
  });

  describe('publishing', () => {
    const processing = (attempts = 0) =>
      row({
        status: PublishQueueStatus.PROCESSING_AT_META,
        creationId: 'creation-1',
        videoUrl: R2_URL,
        attempts,
      });

    it('should publish when Meta finished processing and delete the temporary video', async () => {
      queueWith(processing());
      instagramApi.checkContainerStatus.mockResolvedValue({
        statusCode: 'FINISHED',
      });

      await scheduler.processQueue();

      expect(instagramApi.publishReel).toHaveBeenCalledWith('creation-1');
      expect(lastUpdate()).toMatchObject({
        status: PublishQueueStatus.PUBLISHED,
        metaPostId: 'post-1',
      });
      expect(videoStorage.cleanup).toHaveBeenCalledWith(R2_URL);
    });

    it('should keep waiting while Meta is still processing, counting the attempt', async () => {
      queueWith(processing(3));
      instagramApi.checkContainerStatus.mockResolvedValue({
        statusCode: 'IN_PROGRESS',
      });

      await scheduler.processQueue();

      expect(instagramApi.publishReel).not.toHaveBeenCalled();
      expect(updatesOf()).toEqual([expect.objectContaining({ attempts: 4 })]);
    });

    it('should give up after 60 checks (about 30 minutes) and clean up', async () => {
      queueWith(processing(59));
      instagramApi.checkContainerStatus.mockResolvedValue({
        statusCode: 'IN_PROGRESS',
      });

      await scheduler.processQueue();

      expect(lastUpdate()).toMatchObject({
        status: PublishQueueStatus.FAILED,
        errorLog: expect.stringContaining('Timeout') as unknown,
      });
      expect(videoStorage.cleanup).toHaveBeenCalledWith(R2_URL);
    });

    it.each(['ERROR', 'EXPIRED'])(
      'should fail immediately when Meta reports %s',
      async (statusCode) => {
        queueWith(processing());
        instagramApi.checkContainerStatus.mockResolvedValue({
          statusCode,
          errorMessage: 'formato inválido',
        });

        await scheduler.processQueue();

        expect(lastUpdate()).toMatchObject({
          status: PublishQueueStatus.FAILED,
          errorLog: `Meta status: ${statusCode}. formato inválido`,
        });
        expect(videoStorage.cleanup).toHaveBeenCalledWith(R2_URL);
      },
    );

    it('should treat a failed status check as transient, but still count the attempt', async () => {
      queueWith(processing(10));
      instagramApi.checkContainerStatus.mockRejectedValue(
        new Error('ETIMEDOUT'),
      );

      await scheduler.processQueue();

      expect(lastUpdate()).toMatchObject({ attempts: 11 });
      expect(lastUpdate().status).toBeUndefined();
    });

    it('should time out a job whose status checks keep failing', async () => {
      queueWith(processing(59));
      instagramApi.checkContainerStatus.mockRejectedValue(
        new Error('ETIMEDOUT'),
      );

      await scheduler.processQueue();

      expect(lastUpdate()).toMatchObject({ status: PublishQueueStatus.FAILED });
      expect(videoStorage.cleanup).toHaveBeenCalledWith(R2_URL);
    });
  });

  describe('recoverStuckJobs', () => {
    it('should send only UPLOADING jobs untouched for 15+ minutes back to the queue', async () => {
      const now = new Date('2026-10-12T12:00:00Z').getTime();
      jest.spyOn(Date, 'now').mockReturnValue(now);

      await scheduler.recoverStuckJobs();

      expect(repo.update).toHaveBeenCalledTimes(1);
      const [where, patch] = repo.update.mock.calls[0] as [
        { status: PublishQueueStatus; updatedAt: FindOperator<Date> },
        { status: PublishQueueStatus },
      ];
      expect(where.status).toBe(PublishQueueStatus.UPLOADING);
      expect(where.updatedAt.type).toBe('lessThan');
      expect(where.updatedAt.value).toEqual(new Date(now - 15 * 60 * 1000));
      expect(patch.status).toBe(PublishQueueStatus.PENDING_UPLOAD);
    });
  });
});
