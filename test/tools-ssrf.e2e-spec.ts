import request from 'supertest';
import {
  createSecurityTestApp,
  ISecurityTestApp,
  TEST_USERS,
} from './helpers/create-security-test-app';

describe('Security (e2e): SSRF no scraper (/tools)', () => {
  let ctx: ISecurityTestApp;
  let adminToken: string;

  beforeAll(async () => {
    ctx = await createSecurityTestApp();
    adminToken = ctx.tokenFor(TEST_USERS.admin);
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  const extract = (body: object) =>
    request(ctx.app.getHttpServer())
      .post('/tools/extract-image')
      .auth(adminToken, { type: 'bearer' })
      .send(body);

  const extractBatch = (body: object) =>
    request(ctx.app.getHttpServer())
      .post('/tools/extract-image-batch')
      .auth(adminToken, { type: 'bearer' })
      .send(body);

  it.each([
    ['metadata da cloud', 'http://169.254.169.254/latest/meta-data/'],
    ['Redis local', 'http://127.0.0.1:6379/'],
    ['host parecido', 'https://shopee.com.br.evil.com/'],
  ])('ADMIN com link proibido (%s) → 400', async (_label, link) => {
    await extract({ link }).expect(400);
  });

  it('ADMIN com link da Shopee → 200', async () => {
    await extract({ link: 'https://shopee.com.br/produto-i.1.2' }).expect(200);
  });

  it('lote com um link proibido no meio → 400', async () => {
    await extractBatch({
      links: [
        'https://shopee.com.br/a',
        'http://10.0.0.1/',
        'https://shopee.com.br/b',
      ],
    }).expect(400);
  });

  it('lote acima do limite → 400', async () => {
    const links = Array.from(
      { length: 21 },
      (_, i) => `https://shopee.com.br/p-${i}`,
    );
    await extractBatch({ links }).expect(400);
  });

  it('lote vazio → 400', async () => {
    await extractBatch({ links: [] }).expect(400);
  });

  it('lote válido → 200', async () => {
    await extractBatch({
      links: ['https://shopee.com.br/a', 'https://s.shopee.com.br/b'],
    }).expect(200);
  });
});
