import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  // rawBody: necessário para validar a assinatura HMAC dos webhooks da Meta
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.enableCors({
    origin: '*',
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Ofertas do Zeh — API')
    .setDescription(
      'API do ecossistema de automação para afiliados. Motor de Reels, Webhooks Instagram, Wishlist, Deep Linking e mais.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'JWT',
    )
    .addTag('Offers', 'CRUD de ofertas, filtros, analytics e import')
    .addTag('Auth', 'Login, registro e gerenciamento de token')
    .addTag('Wishlist', 'Favoritos do usuário')
    .addTag('Instagram', 'Motor de Reels, Maestro e Webhooks')
    .addTag('Tools', 'Scraper de imagem e preço')
    .addTag('Admin', 'Backup e operações administrativas')
    .addTag('Deep Link', 'Redirect para app mobile')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'Ofertas do Zeh — API Docs',
    customCss: '.swagger-ui .topbar { display: none }',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
    },
  });

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
