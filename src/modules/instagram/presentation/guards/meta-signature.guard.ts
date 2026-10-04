import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import type { Request } from 'express';

const SIGNATURE_HEADER = 'x-hub-signature-256';
const SIGNATURE_PREFIX = 'sha256=';

/**
 * Verifica que o POST do webhook veio mesmo da Meta: a Meta assina o corpo
 * BRUTO com o App Secret (HMAC-SHA256) e envia em `X-Hub-Signature-256`.
 * Exige `rawBody: true` no NestFactory.create — o corpo já parseado como JSON
 * não reproduz os bytes assinados. Sem segredo configurado, recusa tudo.
 */
@Injectable()
export class MetaSignatureGuard implements CanActivate {
  private readonly logger = new Logger(MetaSignatureGuard.name);
  private readonly appSecret: string;

  constructor(config: ConfigService) {
    this.appSecret = config.get<string>('META_APP_SECRET', '');
    if (!this.appSecret) {
      this.logger.warn(
        'META_APP_SECRET not set — every webhook POST will be rejected',
      );
    }
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request & { rawBody?: Buffer }>();
    const header = request.headers[SIGNATURE_HEADER];

    if (
      !this.appSecret ||
      !request.rawBody ||
      typeof header !== 'string' ||
      !header.startsWith(SIGNATURE_PREFIX)
    ) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const received = Buffer.from(header.slice(SIGNATURE_PREFIX.length), 'hex');
    const expected = createHmac('sha256', this.appSecret)
      .update(request.rawBody)
      .digest();

    // timingSafeEqual exige o mesmo tamanho; tamanho diferente já é inválido
    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      this.logger.warn('Webhook signature mismatch — request rejected');
      throw new UnauthorizedException('Invalid webhook signature');
    }

    return true;
  }
}
