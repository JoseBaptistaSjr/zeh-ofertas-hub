import { DataSource } from 'typeorm';
import { CommentReplyService } from './comment-reply.service';
import { PublishQueueSchema } from '../infrastructure/persistence/publish-queue.schema';
import { OfferSchema } from '../../offers/infrastructure/persistence/offer.schema';
import type { InstagramApiService } from '../infrastructure/api/instagram-api.service';
import type { IMetaWebhookPayload } from '../domain/meta-webhook-payload.interface';

const OFFER_LINK = 'https://s.shopee.com.br/oferta';

function comment(
  text: string,
  overrides: { id?: string; mediaId?: string | null } = {},
) {
  return {
    field: 'comments',
    value: {
      id: overrides.id ?? 'comment-1',
      text,
      media:
        overrides.mediaId === null
          ? undefined
          : { id: overrides.mediaId ?? 'media-1' },
      from: { id: 'u1', username: 'cliente' },
    },
  };
}

const payload = (
  ...changes: ReturnType<typeof comment>[]
): IMetaWebhookPayload => ({
  object: 'instagram',
  entry: [{ id: 'ig-1', changes }],
});

describe('CommentReplyService', () => {
  let queueRepo: { findOne: jest.Mock };
  let offerRepo: { findOne: jest.Mock };
  let api: {
    isEnabled: boolean;
    replyToComment: jest.Mock;
    sendPrivateReply: jest.Mock;
  };
  let service: CommentReplyService;

  beforeEach(() => {
    queueRepo = {
      findOne: jest.fn(({ where }: { where: { metaPostId: string } }) =>
        Promise.resolve(
          where.metaPostId === 'media-1' || where.metaPostId === 'media-2'
            ? { offerId: `offer-for-${where.metaPostId}` }
            : null,
        ),
      ),
    };
    offerRepo = {
      findOne: jest.fn().mockResolvedValue({ id: 'offer-1', link: OFFER_LINK }),
    };
    api = {
      isEnabled: true,
      replyToComment: jest.fn().mockResolvedValue(undefined),
      sendPrivateReply: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      getRepository: (schema: unknown) =>
        schema === PublishQueueSchema ? queueRepo : offerRepo,
    } as unknown as DataSource;
    void OfferSchema;
    service = new CommentReplyService(
      dataSource,
      api as unknown as InstagramApiService,
    );
  });

  it('should send the offer link by DM and a public reply without the link', async () => {
    await service.processWebhookPayload(payload(comment('QUERO!')));

    expect(queueRepo.findOne).toHaveBeenCalledWith({
      where: { metaPostId: 'media-1' },
    });
    expect(api.sendPrivateReply).toHaveBeenCalledWith(
      'comment-1',
      expect.stringContaining(OFFER_LINK),
    );
    expect(api.replyToComment).toHaveBeenCalledTimes(1);
    expect(api.replyToComment).toHaveBeenCalledWith(
      'comment-1',
      expect.not.stringContaining(OFFER_LINK),
    );
  });

  it('should fall back to a public reply with the link when the DM fails', async () => {
    api.sendPrivateReply.mockRejectedValue(new Error('DM bloqueada'));

    await service.processWebhookPayload(payload(comment('quero esse')));

    expect(api.replyToComment).toHaveBeenCalledTimes(2);
    expect(api.replyToComment).toHaveBeenLastCalledWith(
      'comment-1',
      expect.stringContaining(OFFER_LINK),
    );
  });

  it('should ignore comments without the word "quero"', async () => {
    await service.processWebhookPayload(payload(comment('que lindo!')));

    expect(queueRepo.findOne).not.toHaveBeenCalled();
    expect(api.replyToComment).not.toHaveBeenCalled();
    expect(api.sendPrivateReply).not.toHaveBeenCalled();
  });

  it('should also answer "não quero" (accepted behavior: the filter is a simple contains)', async () => {
    await service.processWebhookPayload(payload(comment('não quero')));

    expect(api.sendPrivateReply).toHaveBeenCalledTimes(1);
  });

  it('should ignore a comment without media id', async () => {
    await service.processWebhookPayload(
      payload(comment('quero', { mediaId: null })),
    );

    expect(queueRepo.findOne).not.toHaveBeenCalled();
  });

  it('should not reply on posts that were not published by the queue', async () => {
    await service.processWebhookPayload(
      payload(comment('quero', { mediaId: 'media-desconhecida' })),
    );

    expect(offerRepo.findOne).not.toHaveBeenCalled();
    expect(api.sendPrivateReply).not.toHaveBeenCalled();
  });

  it('should not reply when the offer has no link', async () => {
    offerRepo.findOne.mockResolvedValue({ id: 'offer-1', link: null });

    await service.processWebhookPayload(payload(comment('quero')));

    expect(api.sendPrivateReply).not.toHaveBeenCalled();
  });

  it('should answer every comment when Meta batches several in one delivery', async () => {
    await service.processWebhookPayload({
      object: 'instagram',
      entry: [
        {
          id: 'ig-1',
          changes: [
            comment('quero', { id: 'c1' }),
            comment('oi', { id: 'c2' }),
          ],
        },
        {
          id: 'ig-1',
          changes: [comment('quero também', { id: 'c3', mediaId: 'media-2' })],
        },
      ],
    });

    expect(api.sendPrivateReply.mock.calls.map(([id]) => id as string)).toEqual(
      ['c1', 'c3'],
    );
  });

  it('should keep going when one comment of the batch fails', async () => {
    queueRepo.findOne.mockRejectedValueOnce(new Error('db caiu'));

    await service.processWebhookPayload(
      payload(comment('quero', { id: 'c1' }), comment('quero', { id: 'c2' })),
    );

    expect(api.sendPrivateReply.mock.calls.map(([id]) => id as string)).toEqual(
      ['c2'],
    );
  });

  it('should ignore everything when Instagram is disabled (demo mode)', async () => {
    api.isEnabled = false;

    await service.processWebhookPayload(payload(comment('quero')));

    expect(queueRepo.findOne).not.toHaveBeenCalled();
  });

  it('should ignore payloads without changes', async () => {
    await expect(
      service.processWebhookPayload({ object: 'instagram' }),
    ).resolves.toBeUndefined();
  });
});
