import { Module } from '@nestjs/common';
import { join } from 'path';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { ServeStaticModule } from '@nestjs/serve-static';
import { redisStore } from 'cache-manager-redis-yet';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OffersModule } from './modules/offers';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { ShopeeModule } from './modules/integrations/shopee/shopee.module';
import { HealthModule } from './infrastructure/health/health.module';
import { ToolsModule } from './modules/tools/tools.module';
import { InstagramModule } from './modules/instagram/instagram.module';
import { DatabaseModule } from './infrastructure/database/database.module';
import { DeepLinkModule } from './infrastructure/deep-link/deep-link.module';
import { WishlistModule } from './modules/wishlist';
import { JwtAuthGuard } from './modules/auth/infrastructure/guards/jwt-auth.guard';
import { RolesGuard } from './modules/auth/infrastructure/guards/roles.guard';
import { validateEnv } from './shared/config/env.validation';
import { IntegrationDisabledFilter } from './shared/filters/integration-disabled.filter';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5432),
        username: config.get<string>('DB_USER', 'zeh'),
        password: config.get<string>('DB_PASSWORD', 'zeh_secret'),
        database: config.get<string>('DB_NAME', 'zeh_ofertas'),
        autoLoadEntities: true,
        synchronize: false,
        logging:
          config.get('NODE_ENV') === 'development' ? ['error', 'warn'] : false,
      }),
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 60,
      },
    ]),
    CacheModule.registerAsync({
      isGlobal: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const redisUrl = config.get<string>('REDIS_URL');

        if (redisUrl) {
          try {
            const store = await redisStore({
              url: redisUrl,
              ttl: 60000,
            });
            return { store };
          } catch (err) {
            console.warn(
              'Redis unavailable, falling back to in-memory cache:',
              (err as Error).message,
            );
            return { ttl: 60000 };
          }
        }

        return { ttl: 60000 };
      },
    }),
    // Dashboard administrativo (Vanilla JS) servido pela própria API em /dashboard.
    // Os arquivos são públicos; os dados exigem login (JWT de ADMIN).
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'dashboard'),
      serveRoot: '/dashboard',
    }),
    OffersModule,
    UsersModule,
    AuthModule,
    ShopeeModule,
    HealthModule,
    ToolsModule,
    InstagramModule,
    DatabaseModule,
    DeepLinkModule,
    WishlistModule,
  ],
  providers: [
    // Ordem importa: autentica (JWT) antes de autorizar (papel).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: IntegrationDisabledFilter },
  ],
})
export class AppModule {}
