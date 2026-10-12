import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import axios from 'axios';
import { OfferSchema } from '../persistence/offer.schema';
import { OfferStatus } from '../../domain/offer-status.enum';

@Injectable()
export class ImageValidationScheduler {
  private readonly logger = new Logger(ImageValidationScheduler.name);
  private readonly BATCH_SIZE = 20;
  private readonly TIMEOUT_MS = 5000;

  constructor(private readonly dataSource: DataSource) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleImageValidation(): Promise<void> {
    try {
      const repo = this.dataSource.getRepository(OfferSchema);

      // Busca ofertas ativas com imageUrl preenchida
      const offers = await repo
        .createQueryBuilder('offer')
        .select(['offer.id', 'offer.title', 'offer.imageUrl'])
        .where('offer.status = :status', { status: OfferStatus.ACTIVE })
        .andWhere('offer.imageUrl IS NOT NULL')
        .andWhere("offer.imageUrl != ''")
        .getMany();

      if (offers.length === 0) {
        this.logger.debug('No active offers with images to validate');
        return;
      }

      this.logger.log(
        `Starting image validation for ${offers.length} offers...`,
      );

      let invalidCount = 0;

      // Processa em lotes
      for (let i = 0; i < offers.length; i += this.BATCH_SIZE) {
        const batch = offers.slice(i, i + this.BATCH_SIZE);

        const results = await Promise.allSettled(
          batch.map((offer) => this.validateImage(offer)),
        );

        for (let j = 0; j < results.length; j++) {
          const result = results[j];
          const offer = batch[j];

          if (result.status === 'fulfilled' && result.value === false) {
            // Imagem quebrada — inativa a oferta
            await repo.update(
              { id: offer.id },
              { status: OfferStatus.INACTIVE },
            );
            invalidCount++;
            this.logger.warn(
              `Offer "${offer.title}" (${offer.id}) inactivated — broken image`,
            );
          }
        }

        // Delay entre lotes pra não sobrecarregar
        if (i + this.BATCH_SIZE < offers.length) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }

      this.logger.log(
        `Image validation complete: ${offers.length} checked, ${invalidCount} inactivated`,
      );
    } catch (err) {
      this.logger.error(
        'Image validation failed',
        err instanceof Error ? err.message : err,
      );
    }
  }

  /**
   * Valida se a URL da imagem está acessível.
   * Tenta HEAD primeiro (mais leve), fallback pra GET com range se HEAD falhar.
   * Retorna true se válida, false se quebrada.
   */
  private async validateImage(offer: {
    id: string;
    imageUrl?: string | null;
  }): Promise<boolean> {
    if (!offer.imageUrl) return true; // Sem imagem não é "quebrada"

    // Ignora URLs de placeholder ou localhost
    if (
      offer.imageUrl.startsWith('http://localhost') ||
      offer.imageUrl.includes('placeholder') ||
      offer.imageUrl.includes('via.placeholder')
    ) {
      return true;
    }

    try {
      // Tenta HEAD (mais leve)
      const response = await axios.head(offer.imageUrl, {
        timeout: this.TIMEOUT_MS,
        validateStatus: () => true, // Não lança erro em qualquer status
        maxRedirects: 3,
      });

      // 2xx e 3xx = válido
      if (response.status >= 200 && response.status < 400) {
        return true;
      }

      // 405 Method Not Allowed = CDN não aceita HEAD, tenta GET
      if (response.status === 405) {
        return this.validateWithGet(offer.imageUrl);
      }

      // 404, 410, 403 = imagem quebrada ou removida
      return false;
    } catch {
      // Timeout, DNS error, connection refused = provavelmente quebrada
      // Mas pode ser temporário — só marca se falhar
      try {
        return await this.validateWithGet(offer.imageUrl);
      } catch {
        return false;
      }
    }
  }

  /**
   * Fallback: GET com Range header (baixa só 1 byte pra confirmar que existe).
   */
  private async validateWithGet(url: string): Promise<boolean> {
    try {
      const response = await axios.get(url, {
        timeout: this.TIMEOUT_MS,
        headers: { Range: 'bytes=0-0' },
        validateStatus: () => true,
        maxRedirects: 3,
        responseType: 'arraybuffer',
        maxContentLength: 1024, // Max 1KB
      });

      return response.status >= 200 && response.status < 400;
    } catch {
      return false;
    }
  }
}
