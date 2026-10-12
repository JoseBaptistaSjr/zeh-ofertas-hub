import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InstagramApiService } from '../infrastructure/api/instagram-api.service.js';
import { PublishQueueSchema } from '../infrastructure/persistence/publish-queue.schema.js';
import { OfferSchema } from '../../offers/infrastructure/persistence/offer.schema.js';
import type {
  IMetaCommentValue,
  IMetaWebhookPayload,
} from '../domain/meta-webhook-payload.interface.js';

@Injectable()
export class CommentReplyService {
  private readonly logger = new Logger(CommentReplyService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly instagramApi: InstagramApiService,
  ) {}

  async processWebhookPayload(payload: IMetaWebhookPayload): Promise<void> {
    if (!this.instagramApi.isEnabled) {
      this.logger.warn(
        'Webhook recebido, mas o Instagram está desligado (modo demo) — ignorando',
      );
      return;
    }

    // A Meta pode agrupar vários eventos numa entrega: processa todos,
    // isolando falhas para um comentário não derrubar os outros
    const values = (payload?.entry ?? [])
      .flatMap((entry) => entry.changes ?? [])
      .map((change) => change.value)
      .filter((value): value is IMetaCommentValue => !!value);

    if (values.length === 0) {
      this.logger.debug('Webhook payload without changes value — ignoring');
      return;
    }

    for (const value of values) {
      try {
        await this.processComment(value);
      } catch (err) {
        this.logger.error(
          `Failed to process comment ${value.id ?? 'unknown'}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }

  private async processComment(value: IMetaCommentValue): Promise<void> {
    const text: string | undefined = value.text;
    const commentId: string | undefined = value.id;
    const mediaId: string | undefined = value.media?.id;
    const username: string | undefined = value.from?.username;

    if (!text || !commentId || !mediaId) {
      this.logger.debug(
        'Webhook missing text, commentId or mediaId — ignoring',
      );
      return;
    }

    this.logger.log(
      `Comment from @${username || 'unknown'}: "${text}" on media ${mediaId}`,
    );

    // REGRA 1: Filtro de intenção — só responde se contém "quero"
    if (!text.toLowerCase().includes('quero')) {
      this.logger.debug(`Comment does not contain "quero" — ignoring`);
      return;
    }

    // REGRA 2: Busca a oferta via publish_queue
    // publish_queue.offerId é UUID string, NÃO é relation — precisa de 2 queries
    const queueRepo = this.dataSource.getRepository(PublishQueueSchema);
    const queueEntry = await queueRepo.findOne({
      where: { metaPostId: mediaId },
    });

    if (!queueEntry) {
      this.logger.warn(`No queue entry found for media_id ${mediaId}`);
      return;
    }

    // Busca a oferta pra pegar o link de afiliado
    const offerRepo = this.dataSource.getRepository(OfferSchema);
    const offer = await offerRepo.findOne({
      where: { id: queueEntry.offerId },
    });

    if (!offer || !offer.link) {
      this.logger.warn(
        `Offer not found or has no link for offerId ${queueEntry.offerId}`,
      );
      return;
    }

    // REGRA 3: Resposta dupla — público + DM
    const publicMessage = `Opa @${username || ''}! 🚀 Acabei de te enviar o link no direct! Confere lá.`;
    const privateMessage = `Aqui está o link da oferta que você pediu: ${offer.link}\n\nAproveite! 🔥`;

    // Fallback: se DM falhar, o comentário público terá o link
    const publicFallbackMessage = `Opa @${username || ''}! 🔥 Aqui está o link da oferta: ${offer.link}`;

    try {
      // Tenta ambos em paralelo — DM pode falhar sem afetar o público
      const [publicResult, privateResult] = await Promise.allSettled([
        this.instagramApi.replyToComment(commentId, publicMessage),
        this.instagramApi.sendPrivateReply(commentId, privateMessage),
      ]);

      const dmSent = privateResult.status === 'fulfilled';

      if (!dmSent) {
        // DM falhou — responde publicamente COM o link como fallback
        this.logger.warn('DM failed, sending link in public reply as fallback');
        try {
          await this.instagramApi.replyToComment(
            commentId,
            publicFallbackMessage,
          );
        } catch {
          // Se o público já foi enviado (sem link), pelo menos algo chegou
        }
      }

      this.logger.log(
        `Replied to @${username} on media ${mediaId} — public: ${publicResult.status}, DM: ${privateResult.status}`,
      );
    } catch (err) {
      this.logger.error(
        `Failed to reply: ${err instanceof Error ? err.message : err}`,
      );
    }
  }
}
