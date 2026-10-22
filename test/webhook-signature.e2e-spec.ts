import request from 'supertest';
import { createHmac } from 'crypto';
import {
  createSecurityTestApp,
  ISecurityTestApp,
  TEST_META_APP_SECRET,
  TEST_WEBHOOK_VERIFY_TOKEN,
} from './helpers/create-security-test-app';

describe('Security (e2e): assinatura do webhook da Meta', () => {
  let ctx: ISecurityTestApp;

  const payload = JSON.stringify({
    object: 'instagram',
    entry: [
      {
        id: '1784',
        time: 1790000000,
        changes: [
          {
            field: 'comments',
            value: {
              id: 'comment-1',
              text: 'quero!',
              media: { id: 'media-1' },
              from: { id: 'u-1', username: 'cliente' },
              campo_novo_da_meta: true,
            },
          },
        ],
      },
    ],
  });

  const sign = (raw: string, key = TEST_META_APP_SECRET) =>
    'sha256=' + createHmac('sha256', key).update(raw).digest('hex');

  const post = (body: string, signature?: string) => {
    const req = request(ctx.app.getHttpServer())
      .post('/webhooks/instagram')
      .set('Content-Type', 'application/json');
    if (signature) req.set('X-Hub-Signature-256', signature);
    return req.send(body);
  };

  beforeAll(async () => {
    ctx = await createSecurityTestApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(() => {
    ctx.commentReply.processWebhookPayload.mockClear();
  });

  it('sem assinatura → 401 e o bot não é acionado', async () => {
    await post(payload).expect(401);
    expect(ctx.commentReply.processWebhookPayload).not.toHaveBeenCalled();
  });

  it('assinatura com outro segredo → 401 e o bot não é acionado', async () => {
    await post(payload, sign(payload, 'segredo-do-atacante')).expect(401);
    expect(ctx.commentReply.processWebhookPayload).not.toHaveBeenCalled();
  });

  it('corpo alterado depois de assinado → 401', async () => {
    const tampered = payload.replace('quero!', 'quero tudo!');
    await post(tampered, sign(payload)).expect(401);
    expect(ctx.commentReply.processWebhookPayload).not.toHaveBeenCalled();
  });

  it('assinatura válida → 200, com campos extras da Meta aceitos', async () => {
    const res = await post(payload, sign(payload)).expect(200);
    expect(res.text).toBe('EVENT_RECEIVED');
    expect(ctx.commentReply.processWebhookPayload).toHaveBeenCalledWith(
      JSON.parse(payload),
    );
  });

  describe('handshake GET (não usa assinatura, só o verify token)', () => {
    const handshake = (token: string) =>
      request(ctx.app.getHttpServer()).get('/webhooks/instagram').query({
        'hub.mode': 'subscribe',
        'hub.verify_token': token,
        'hub.challenge': '42',
      });

    it('token correto → 200 devolvendo o challenge', async () => {
      const res = await handshake(TEST_WEBHOOK_VERIFY_TOKEN).expect(200);
      expect(res.text).toBe('42');
    });

    it('token errado → 403', async () => {
      await handshake('errado').expect(403);
    });
  });
});
