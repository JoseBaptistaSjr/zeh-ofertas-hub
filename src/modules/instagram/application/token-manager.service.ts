import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { InstagramApiService } from '../infrastructure/api/instagram-api.service.js';

@Injectable()
export class TokenManagerService {
  private readonly logger = new Logger(TokenManagerService.name);

  constructor(
    private readonly instagramApi: InstagramApiService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /**
   * Roda diariamente à meia-noite.
   * Verifica se faz mais de 30 dias desde o último refresh.
   * Usa tabela simples de config no banco (sobrevive a deploys).
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleTokenRefresh(): Promise<void> {
    if (!this.instagramApi.isEnabled) return; // modo demo: não há token para renovar

    try {
      // Busca última data de refresh no banco
      const rows = await this.dataSource.query<{ value: string }[]>(
        `SELECT value FROM app_config WHERE key = 'meta_token_last_refresh' LIMIT 1`,
      );

      const lastValue = rows[0]?.value;
      const lastRefresh = lastValue ? new Date(lastValue) : null;
      const now = new Date();
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

      if (lastRefresh && now.getTime() - lastRefresh.getTime() < thirtyDaysMs) {
        const daysAgo = Math.floor(
          (now.getTime() - lastRefresh.getTime()) / (24 * 60 * 60 * 1000),
        );
        this.logger.debug(
          `Token refreshed ${daysAgo} days ago — skipping (next in ${30 - daysAgo} days)`,
        );
        return;
      }

      this.logger.log('Token refresh needed — calling Meta OAuth...');

      const newToken = await this.instagramApi.refreshLongLivedToken();

      if (!newToken) {
        this.logger.error('Token refresh failed — no new token received');
        return;
      }

      // Atualiza token em memória
      this.instagramApi.updateAccessToken(newToken);

      // Salva data do refresh no banco (upsert)
      await this.dataSource.query(
        `INSERT INTO app_config (key, value) VALUES ('meta_token_last_refresh', $1)
         ON CONFLICT (key) DO UPDATE SET value = $1`,
        [now.toISOString()],
      );

      // AVISO: o .env NÃO é atualizado automaticamente
      // Após o próximo deploy, o token antigo do .env será usado até o cron renovar de novo
      this.logger.warn(
        '⚠️ Token renovado em memória. Para persistir entre deploys, atualize META_ACCESS_TOKEN no .env/Render com o novo token.',
      );
    } catch (err) {
      this.logger.error(
        'Token manager failed',
        err instanceof Error ? err.message : err,
      );
    }
  }
}
