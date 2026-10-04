import { ArgumentsHost } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  findMissingEnv,
  IntegrationDisabledError,
} from './integration-disabled.error';
import { IntegrationDisabledFilter } from '../filters/integration-disabled.filter';

describe('IntegrationDisabledError', () => {
  it('should list empty, blank and missing variables', () => {
    const env: Record<string, string> = { A: 'ok', B: '', C: '   ' };
    const config = {
      get: (key: string) => env[key],
    } as unknown as ConfigService;

    expect(findMissingEnv(config, ['A', 'B', 'C', 'D'])).toEqual([
      'B',
      'C',
      'D',
    ]);
  });

  it('should be turned into a 503 with the integration and missing variables', () => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;

    new IntegrationDisabledFilter().catch(
      new IntegrationDisabledError('Shopee Afiliados', [
        'SHOPEE_APP_ID',
        'SHOPEE_SECRET',
      ]),
      host,
    );

    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 503,
        integration: 'Shopee Afiliados',
        message: expect.stringContaining(
          'SHOPEE_APP_ID, SHOPEE_SECRET',
        ) as unknown,
      }),
    );
  });
});
