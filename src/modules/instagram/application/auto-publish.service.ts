import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ReelsQueueService } from './reels-queue.service.js';
import { GeminiCaptionService } from './gemini-caption.service.js';

/** Linha devolvida pela consulta do Maestro (DECIMAL chega como string). */
interface IOfferToPublish {
  id: string;
  title: string;
  discounted_price: string;
  original_price: string;
  link: string;
  video_url: string;
}

@Injectable()
export class AutoPublishService {
  private readonly logger = new Logger(AutoPublishService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly reelsQueue: ReelsQueueService,
    private readonly geminiCaption: GeminiCaptionService,
  ) {}

  /** Disparo manual (POST /instagram/publish/force): 503 se a publicação estiver desligada. */
  async runNow(): Promise<void> {
    this.reelsQueue.assertPublishingEnabled();
    await this.handleCron();
  }

  @Cron(process.env.PUBLISH_CRON_EXPRESSION || '0 */4 * * *')
  async handleCron(): Promise<void> {
    if (!this.reelsQueue.isPublishingEnabled()) {
      this.logger.debug(
        'Maestro: publicação de Reels desligada (modo demo) — pulando',
      );
      return;
    }

    try {
      this.logger.log('Maestro: buscando oferta inédita para publicar...');

      // Busca 1 oferta que:
      // 1. Tem publishTarget INSTAGRAM ou BOTH
      // 2. Tem videoUrl preenchido (sem vídeo = sem Reel)
      // 3. NÃO existe na publish_queue ainda
      // 4. Está ACTIVE
      const result = await this.dataSource.query<IOfferToPublish[]>(`
        SELECT o.id, o.title, o.discounted_price, o.original_price, o.link, o.video_url
        FROM offers o
        LEFT JOIN publish_queue pq ON pq.offer_id = o.id
        WHERE pq.id IS NULL
          AND o.publish_target IN ('INSTAGRAM', 'BOTH')
          AND o.video_url IS NOT NULL
          AND o.status = 'ACTIVE'
        ORDER BY o.created_at DESC
        LIMIT 1
      `);

      if (!result || result.length === 0) {
        this.logger.log(
          'Maestro: nenhuma oferta inédita encontrada. Voltando a dormir.',
        );
        return;
      }

      const offer = result[0];
      this.logger.log(
        `Maestro: oferta encontrada — "${offer.title}" (${offer.id})`,
      );

      // Gera legenda via Gemini
      const oldPrice =
        Number(offer.original_price) || Number(offer.discounted_price) * 1.2;
      const newPrice = Number(offer.discounted_price) || 0;

      const caption = await this.geminiCaption.generateReelCaption(
        offer.title,
        oldPrice,
        newPrice,
        offer.link,
      );

      // Enfileira na publish_queue
      const queueId = await this.reelsQueue.enqueueVideo(
        offer.id,
        offer.video_url,
        caption,
      );

      this.logger.log(
        `Maestro: oferta "${offer.title}" enfileirada com ID ${queueId}`,
      );
    } catch (err) {
      this.logger.error(
        'Maestro: erro no ciclo de auto-publicação',
        err instanceof Error ? err.message : err,
      );
    }
  }
}
