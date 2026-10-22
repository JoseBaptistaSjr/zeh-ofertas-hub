import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { CacheModule } from '@nestjs/cache-manager';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { App } from 'supertest/types';
import { JwtAuthGuard } from '../../src/modules/auth/infrastructure/guards/jwt-auth.guard';
import { RolesGuard } from '../../src/modules/auth/infrastructure/guards/roles.guard';
import { JwtStrategy } from '../../src/modules/auth/infrastructure/strategies/jwt.strategy';
import { AuthController } from '../../src/modules/auth/presentation/auth.controller';
import { OffersController } from '../../src/modules/offers/presentation/offers.controller';
import { GetOfferByIdUseCase } from '../../src/modules/offers/application/use-cases/get-offer-by-id.use-case';
import { WishlistController } from '../../src/modules/wishlist/presentation/wishlist.controller';
import { ToolsController } from '../../src/modules/tools/tools.controller';
import { BackupController } from '../../src/infrastructure/database/backup.controller';
import { DeepLinkController } from '../../src/infrastructure/deep-link/deep-link.controller';
import { HealthController } from '../../src/infrastructure/health/health.controller';
import { AutoPublishController } from '../../src/modules/instagram/presentation/auto-publish.controller';
import { ShopeeController } from '../../src/modules/integrations/shopee/shopee.controller';
import { WebhooksController } from '../../src/modules/instagram/presentation/webhooks.controller';
import { MetaSignatureGuard } from '../../src/modules/instagram/presentation/guards/meta-signature.guard';
import { CommentReplyService } from '../../src/modules/instagram/application/comment-reply.service';
import { UsersService } from '../../src/modules/users/users.service';
import { UserRole } from '../../src/modules/users/domain/user-role.enum';

export const TEST_JWT_SECRET = 'e2e-test-secret-'.padEnd(64, 'x');
export const TEST_META_APP_SECRET = 'e2e-meta-app-secret';
export const TEST_WEBHOOK_VERIFY_TOKEN = 'e2e-verify-token';
export const TEST_APP_URL = 'http://api.zeh.test';

export const TEST_USERS = {
  admin: { id: randomUUID(), email: 'admin@zeh.test', role: UserRole.ADMIN },
  user: { id: randomUUID(), email: 'user@zeh.test', role: UserRole.USER },
};

export interface ISecurityTestApp {
  app: INestApplication<App>;
  commentReply: { processWebhookPayload: jest.Mock };
  tokenFor: (user: { id: string; email: string; role?: UserRole }) => string;
}

/**
 * Qualquer provider não declarado (use cases, services de integração) vira um
 * objeto cujos métodos são jest.fn() resolvendo `undefined`. Os testes de
 * segurança só olham status HTTP, então controllers e guards são REAIS e o
 * resto não toca banco, Redis nem APIs externas.
 */
function autoMock(): Record<string | symbol, unknown> {
  return new Proxy({} as Record<string | symbol, unknown>, {
    get(target, prop) {
      if (prop === 'then') return undefined; // não parecer uma Promise
      target[prop] ??= jest.fn().mockResolvedValue(undefined);
      return target[prop];
    },
  });
}

export async function createSecurityTestApp(): Promise<ISecurityTestApp> {
  const users = [TEST_USERS.admin, TEST_USERS.user];

  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [
          () => ({
            JWT_SECRET: TEST_JWT_SECRET,
            META_APP_SECRET: TEST_META_APP_SECRET,
            WEBHOOK_VERIFY_TOKEN: TEST_WEBHOOK_VERIFY_TOKEN,
            APP_URL: TEST_APP_URL,
          }),
        ],
      }),
      PassportModule,
      JwtModule.register({
        secret: TEST_JWT_SECRET,
        signOptions: { expiresIn: '5m' },
      }),
      CacheModule.register({ isGlobal: true }),
    ],
    controllers: [
      AuthController,
      OffersController,
      WishlistController,
      ToolsController,
      BackupController,
      DeepLinkController,
      HealthController,
      AutoPublishController,
      ShopeeController,
      WebhooksController,
    ],
    providers: [
      JwtStrategy,
      MetaSignatureGuard,
      {
        provide: CommentReplyService,
        useValue: {
          processWebhookPayload: jest.fn().mockResolvedValue(undefined),
        },
      },
      // Mesma ordem do AppModule: autentica, depois autoriza
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      { provide: APP_GUARD, useClass: RolesGuard },
      {
        provide: UsersService,
        useValue: {
          findById: jest.fn((id: string) =>
            Promise.resolve(users.find((u) => u.id === id) ?? null),
          ),
          findByEmail: jest.fn().mockResolvedValue(null),
          updatePushToken: jest.fn().mockResolvedValue(undefined),
        },
      },
      {
        provide: GetOfferByIdUseCase,
        useValue: {
          execute: jest.fn().mockResolvedValue({
            id: randomUUID(),
            title: 'Oferta de teste',
            link: 'https://shopee.com.br/produto-teste',
            discountedPrice: 99.9,
            originalPrice: 149.9,
          }),
        },
      },
    ],
  })
    // Só mocka classes de serviço. Parâmetros opcionais tipados como objeto
    // (ex.: as options do ParseUUIDPipe) chegam como `Object` e ficam sem valor.
    .useMocker((token) => (token === Object ? undefined : autoMock()))
    .compile();

  // rawBody igual ao main.ts: a assinatura do webhook é calculada sobre os bytes brutos
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    rawBody: true,
  });
  // Mesmo ValidationPipe do main.ts
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();

  const jwt = moduleRef.get(JwtService);
  const tokenFor = (user: { id: string; email: string; role?: UserRole }) =>
    jwt.sign({ sub: user.id, email: user.email, role: user.role });

  return { app, tokenFor, commentReply: moduleRef.get(CommentReplyService) };
}
