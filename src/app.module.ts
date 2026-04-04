import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { OffersModule } from './modules/offers';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { ShopeeModule } from './modules/integrations/shopee/shopee.module';
import { HealthModule } from './infrastructure/health/health.module';
import { ToolsModule } from './modules/tools/tools.module';
import { InstagramModule } from './modules/instagram/instagram.module';
import { JwtAuthGuard } from './modules/auth/infrastructure/guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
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
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 60,
    }]),
    OffersModule,
    UsersModule,
    AuthModule,
    ShopeeModule,
    HealthModule,
    ToolsModule,
    InstagramModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
