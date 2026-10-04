import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Res,
  Logger,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../../shared/decorators/public.decorator.js';
import { CommentReplyService } from '../application/comment-reply.service.js';
import { MetaSignatureGuard } from './guards/meta-signature.guard.js';
import type { IMetaWebhookPayload } from '../domain/meta-webhook-payload.interface.js';
import type { Response } from 'express';

@ApiTags('Instagram')
@SkipThrottle()
@Public()
@Controller('webhooks/instagram')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);
  private readonly verifyToken: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly commentReplyService: CommentReplyService,
  ) {
    this.verifyToken = this.configService.get<string>(
      'WEBHOOK_VERIFY_TOKEN',
      '',
    );
    if (!this.verifyToken) {
      this.logger.warn(
        'WEBHOOK_VERIFY_TOKEN not set — webhook verification will fail',
      );
    }
  }

  /**
   * Handshake — Meta envia GET com challenge para verificar o endpoint.
   * Deve retornar o challenge como TEXTO PURO (não JSON).
   */
  @ApiOperation({ summary: 'Verificação de webhook da Meta (handshake)' })
  @Get()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ): void {
    this.logger.log(
      `Webhook verify: mode=${mode}, token=${verifyToken ? '***' : 'empty'}`,
    );

    if (mode === 'subscribe' && verifyToken === this.verifyToken) {
      this.logger.log('Webhook verified successfully');
      res.status(200).send(challenge);
      return;
    }

    this.logger.warn('Webhook verification failed — token mismatch');
    throw new ForbiddenException('Verification failed');
  }

  /**
   * Recepção de eventos — Meta envia POST quando alguém comenta.
   * DEVE retornar 200 imediatamente (Meta dá timeout em 20s).
   * Rota pública, mas só aceita corpos assinados pela Meta (MetaSignatureGuard).
   */
  @ApiOperation({ summary: 'Recepção de eventos de comentários da Meta' })
  @Post()
  @UseGuards(MetaSignatureGuard)
  @HttpCode(HttpStatus.OK)
  receive(@Body() body: IMetaWebhookPayload, @Res() res: Response): void {
    // Responde 200 IMEDIATAMENTE — Meta precisa disso rápido
    res.status(200).send('EVENT_RECEIVED');

    // Fire and forget — não bloqueia a resposta
    this.commentReplyService
      .processWebhookPayload(body)
      .catch((err) => this.logger.error('Webhook processing failed', err));
  }
}
