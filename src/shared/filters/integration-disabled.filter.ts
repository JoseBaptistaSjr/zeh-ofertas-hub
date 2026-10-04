import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { IntegrationDisabledError } from '../integrations/integration-disabled.error';

/** Integração não configurada → 503 com mensagem acionável, em vez de 500. */
@Catch(IntegrationDisabledError)
export class IntegrationDisabledFilter implements ExceptionFilter {
  catch(error: IntegrationDisabledError, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.SERVICE_UNAVAILABLE)
      .json({
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        error: 'Service Unavailable',
        integration: error.integration,
        message: error.message,
      });
  }
}
