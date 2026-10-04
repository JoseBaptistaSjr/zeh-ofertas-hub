import { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { ShopeeController } from '../src/modules/integrations/shopee/shopee.controller';
import { ShopeeService } from '../src/modules/integrations/shopee/shopee.service';
import { CreateOfferUseCase } from '../src/modules/offers/application/use-cases/create-offer.use-case';
import { IntegrationDisabledFilter } from '../src/shared/filters/integration-disabled.filter';

/**
 * Modo demo: o ShopeeService REAL, sem SHOPEE_APP_ID/SHOPEE_SECRET, precisa
 * responder 503 com a lista do que falta, e nunca chamar a API da Shopee.
 * (Autorização é coberta em security.e2e-spec.ts; aqui não há guards.)
 */
describe('Demo mode (e2e): integração desligada responde 503', () => {
  let app: INestApplication<App>;
  const httpService = { post: jest.fn(), axiosRef: { post: jest.fn() } };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ ignoreEnvFile: true, load: [() => ({})] }),
      ],
      controllers: [ShopeeController],
      providers: [
        ShopeeService,
        { provide: HttpService, useValue: httpService },
        { provide: CreateOfferUseCase, useValue: { execute: jest.fn() } },
        { provide: APP_FILTER, useClass: IntegrationDisabledFilter },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /shopee/search → 503 explicando quais variáveis faltam', async () => {
    const res = await request(app.getHttpServer())
      .get('/shopee/search')
      .query({ keyword: 'fone' })
      .expect(503);

    expect(res.body).toEqual({
      statusCode: 503,
      error: 'Service Unavailable',
      integration: 'Shopee Afiliados',
      message: expect.stringContaining(
        'SHOPEE_APP_ID, SHOPEE_SECRET',
      ) as unknown,
    });
    expect(httpService.post).not.toHaveBeenCalled();
    expect(httpService.axiosRef.post).not.toHaveBeenCalled();
  });

  it('POST /shopee/sync → 503', async () => {
    await request(app.getHttpServer())
      .post('/shopee/sync')
      .send({})
      .expect(503);
  });
});
