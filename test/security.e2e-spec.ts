import request from 'supertest';
import { randomUUID } from 'crypto';
import { UserRole } from '../src/modules/users/domain/user-role.enum';
import {
  createSecurityTestApp,
  ISecurityTestApp,
  TEST_APP_URL,
  TEST_USERS,
} from './helpers/create-security-test-app';

describe('Security (e2e): autorização por papel', () => {
  let ctx: ISecurityTestApp;
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    ctx = await createSecurityTestApp();
    adminToken = ctx.tokenFor(TEST_USERS.admin);
    userToken = ctx.tokenFor(TEST_USERS.user);
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  const http = () => request(ctx.app.getHttpServer());
  const id = randomUUID();

  // Rotas administrativas: USER recebe 403, ADMIN passa
  const adminRoutes: Array<{
    name: string;
    call: (token: string) => request.Test;
    ok: number;
  }> = [
    {
      name: 'DELETE /offers/:id',
      call: (t) => http().delete(`/offers/${id}`).auth(t, { type: 'bearer' }),
      ok: 204,
    },
    {
      name: 'POST /offers/bulk-delete',
      call: (t) =>
        http()
          .post('/offers/bulk-delete')
          .auth(t, { type: 'bearer' })
          .send({ ids: [id] }),
      ok: 200,
    },
    {
      name: 'POST /offers/import/rollback',
      call: (t) =>
        http().post('/offers/import/rollback').auth(t, { type: 'bearer' }),
      ok: 200,
    },
    {
      name: 'GET /offers/analytics',
      call: (t) => http().get('/offers/analytics').auth(t, { type: 'bearer' }),
      ok: 200,
    },
    {
      name: 'POST /offers/:id/publish-reel',
      call: (t) =>
        http()
          .post(`/offers/${id}/publish-reel`)
          .auth(t, { type: 'bearer' })
          .send({ videoUrl: 'https://exemplo.com/video.mp4' }),
      ok: 201,
    },
    {
      name: 'POST /admin/backup/force',
      call: (t) =>
        http().post('/admin/backup/force').auth(t, { type: 'bearer' }),
      ok: 200,
    },
    {
      name: 'POST /tools/extract-image',
      call: (t) =>
        http()
          .post('/tools/extract-image')
          .auth(t, { type: 'bearer' })
          .send({ link: 'https://shopee.com.br/x' }),
      ok: 200,
    },
    {
      name: 'POST /instagram/publish/force',
      call: (t) =>
        http().post('/instagram/publish/force').auth(t, { type: 'bearer' }),
      ok: 200,
    },
    {
      name: 'POST /shopee/sync',
      call: (t) =>
        http().post('/shopee/sync').auth(t, { type: 'bearer' }).send({}),
      ok: 200,
    },
  ];

  describe.each(adminRoutes)('$name', ({ call, ok }) => {
    it('USER → 403', async () => {
      await call(userToken).expect(403);
    });

    it(`ADMIN → ${ok}`, async () => {
      await call(adminToken).expect(ok);
    });
  });

  describe('autenticação', () => {
    it('sem token → 401 numa rota de admin', async () => {
      await http().delete(`/offers/${id}`).expect(401);
    });

    it('token assinado com outro segredo → 401', async () => {
      const forged =
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
        Buffer.from(
          JSON.stringify({
            sub: TEST_USERS.admin.id,
            email: 'x',
            role: 'ADMIN',
          }),
        ).toString('base64url') +
        '.assinatura-invalida';
      await http()
        .get('/offers/analytics')
        .auth(forged, { type: 'bearer' })
        .expect(401);
    });

    it('token válido de usuário apagado → 401', async () => {
      const ghost = ctx.tokenFor({
        id: randomUUID(),
        email: 'ghost@zeh.test',
        role: UserRole.ADMIN,
      });
      await http()
        .get('/offers/analytics')
        .auth(ghost, { type: 'bearer' })
        .expect(401);
    });

    it('token de USER que diz ser ADMIN no payload continua USER (papel vem do banco) → 403', async () => {
      const lying = ctx.tokenFor({ ...TEST_USERS.user, role: UserRole.ADMIN });
      await http()
        .get('/offers/analytics')
        .auth(lying, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('rotas de usuário comum', () => {
    it('USER → 200 em GET /wishlist', async () => {
      await http()
        .get('/wishlist')
        .auth(userToken, { type: 'bearer' })
        .expect(200);
    });

    it('USER → 200 em GET /auth/me, com o papel na resposta', async () => {
      const res = await http()
        .get('/auth/me')
        .auth(userToken, { type: 'bearer' })
        .expect(200);
      expect((res.body as { role: UserRole }).role).toBe(UserRole.USER);
    });

    it('sem token → 401 em GET /wishlist', async () => {
      await http().get('/wishlist').expect(401);
    });
  });

  describe('rotas públicas', () => {
    it('GET /health → 200 sem token', async () => {
      await http().get('/health').expect(200);
    });

    it('GET /offers → 200 sem token', async () => {
      await http().get('/offers').expect(200);
    });

    it('POST /auth/register com role no body → 400 (não dá para se cadastrar como ADMIN)', async () => {
      await http()
        .post('/auth/register')
        .send({
          email: 'novo@zeh.test',
          password: 'senha-forte-123',
          role: 'ADMIN',
        })
        .expect(400);
    });
  });

  describe('deep link', () => {
    it('id que não é UUID (tentativa de XSS) → 400', async () => {
      await http()
        .get('/app/offer/%3Cscript%3Ealert(1)%3C%2Fscript%3E')
        .expect(400);
    });

    it('UUID válido → 200 com HTML', async () => {
      const res = await http().get(`/app/offer/${id}`).expect(200);
      expect(res.text).toContain(`zehofertasapp://offer/${id}`);
    });

    it('link de fallback usa o APP_URL, não um endereço fixo', async () => {
      const res = await http().get(`/app/offer/${id}`).expect(200);
      expect(res.text).toContain(`${TEST_APP_URL}/offers/${id}`);
      expect(res.text).not.toContain('onrender.com');
    });
  });
});
