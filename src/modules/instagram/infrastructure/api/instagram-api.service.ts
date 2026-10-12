import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import {
  findMissingEnv,
  IntegrationDisabledError,
} from '../../../../shared/integrations/integration-disabled.error';

const INSTAGRAM_ENV = ['INSTAGRAM_ACCOUNT_ID', 'META_ACCESS_TOKEN'] as const;

/** Respostas da Graph API usadas aqui (só os campos lidos). */
interface IMetaIdResponse {
  id: string;
}
interface IMetaContainerStatus {
  status_code: string;
  status?: string;
}
interface IMetaTokenResponse {
  access_token?: string;
}
interface IMetaErrorBody {
  error?: { code?: number | string; message?: string; type?: string };
}

@Injectable()
export class InstagramApiService {
  private readonly logger = new Logger(InstagramApiService.name);
  private readonly BASE_URL = 'https://graph.facebook.com/v25.0';
  private readonly accountId: string = '';
  private accessToken: string = '';
  private readonly missingEnv: string[];

  constructor(
    private readonly httpService: HttpService,
    private readonly config: ConfigService,
  ) {
    this.missingEnv = findMissingEnv(this.config, INSTAGRAM_ENV);
    if (this.missingEnv.length > 0) {
      this.logger.warn(
        `Instagram desligado (modo demo): defina ${this.missingEnv.join(', ')} para publicar Reels e responder comentários`,
      );
      return;
    }

    this.accountId = this.config.getOrThrow<string>('INSTAGRAM_ACCOUNT_ID');
    this.accessToken = this.config.getOrThrow<string>('META_ACCESS_TOKEN');
  }

  get isEnabled(): boolean {
    return this.missingEnv.length === 0;
  }

  private assertEnabled(): void {
    if (!this.isEnabled) {
      throw new IntegrationDisabledError('Instagram', this.missingEnv);
    }
  }

  /**
   * Passo 1: Cria um container de mídia Reel no Instagram.
   * Retorna o creation_id usado nas etapas seguintes.
   */
  async createReelContainer(
    videoUrl: string,
    caption: string,
  ): Promise<string> {
    this.assertEnabled();
    const url = `${this.BASE_URL}/${this.accountId}/media`;
    try {
      const { data } = await this.httpService.axiosRef.post<IMetaIdResponse>(
        url,
        null,
        {
          params: {
            media_type: 'REELS',
            video_url: videoUrl,
            caption,
            access_token: this.accessToken,
          },
        },
      );
      return data.id;
    } catch (error) {
      const message = this.extractMetaError(error);
      this.logger.error(`createReelContainer failed: ${message}`, videoUrl);
      throw new Error(message);
    }
  }

  /**
   * Passo 2: Verifica o status de processamento do container.
   * Faça polling até status_code === 'FINISHED' antes de publicar.
   */
  async checkContainerStatus(
    creationId: string,
  ): Promise<{ statusCode: string; errorMessage?: string }> {
    this.assertEnabled();
    const url = `${this.BASE_URL}/${creationId}`;
    try {
      const { data } =
        await this.httpService.axiosRef.get<IMetaContainerStatus>(url, {
          params: {
            fields: 'status_code,status',
            access_token: this.accessToken,
          },
        });
      return {
        statusCode: data.status_code,
        errorMessage: data.status_code === 'ERROR' ? data.status : undefined,
      };
    } catch (error) {
      const message = this.extractMetaError(error);
      this.logger.error(`checkContainerStatus failed: ${message}`, creationId);
      throw new Error(message);
    }
  }

  /**
   * Passo 3: Publica o Reel usando o creation_id já processado.
   * Retorna o ID final da postagem publicada.
   */
  async publishReel(creationId: string): Promise<string> {
    this.assertEnabled();
    const url = `${this.BASE_URL}/${this.accountId}/media_publish`;
    try {
      const { data } = await this.httpService.axiosRef.post<IMetaIdResponse>(
        url,
        null,
        {
          params: {
            creation_id: creationId,
            access_token: this.accessToken,
          },
        },
      );
      return data.id;
    } catch (error) {
      const message = this.extractMetaError(error);
      this.logger.error(`publishReel failed: ${message}`, creationId);
      throw new Error(message);
    }
  }

  /**
   * Responde a um comentário no Instagram via Graph API.
   */
  async replyToComment(commentId: string, message: string): Promise<void> {
    this.assertEnabled();
    try {
      await this.httpService.axiosRef.post(
        `${this.BASE_URL}/${commentId}/replies`,
        null,
        {
          params: {
            message,
            access_token: this.accessToken,
          },
        },
      );
      this.logger.log(`Replied to comment ${commentId}`);
    } catch (err) {
      const errorMsg = this.extractMetaError(err);
      this.logger.error(`Failed to reply to comment ${commentId}: ${errorMsg}`);
      throw new Error(errorMsg);
    }
  }

  /**
   * Envia mensagem privada (DM) em resposta a um comentário.
   * Requer permissão pages_messaging — pode falhar se não aprovada.
   */
  async sendPrivateReply(commentId: string, message: string): Promise<void> {
    this.assertEnabled();
    try {
      await this.httpService.axiosRef.post(
        `${this.BASE_URL}/${commentId}/private_replies`,
        null,
        {
          params: {
            message,
            access_token: this.accessToken,
          },
        },
      );
      this.logger.log(`Private reply sent for comment ${commentId}`);
    } catch (err) {
      const errorMsg = this.extractMetaError(err);
      this.logger.warn(
        `Private reply failed for comment ${commentId}: ${errorMsg}`,
      );
      // NÃO relança — DM é best-effort, o comentário público é o fallback
    }
  }

  /**
   * Renova o Long-Lived Token via Facebook OAuth.
   * Retorna o novo token ou null se falhar.
   */
  async refreshLongLivedToken(): Promise<string | null> {
    this.assertEnabled();
    const clientId = this.config.get<string>('FACEBOOK_CLIENT_ID');
    const clientSecret = this.config.get<string>('FACEBOOK_CLIENT_SECRET');

    if (!clientId || !clientSecret) {
      this.logger.warn(
        'FACEBOOK_CLIENT_ID or FACEBOOK_CLIENT_SECRET not set — token refresh skipped',
      );
      return null;
    }

    try {
      const { data } = await this.httpService.axiosRef.get<IMetaTokenResponse>(
        `${this.BASE_URL}/oauth/access_token`,
        {
          params: {
            grant_type: 'fb_exchange_token',
            client_id: clientId,
            client_secret: clientSecret,
            fb_exchange_token: this.accessToken,
          },
        },
      );

      if (data?.access_token) {
        this.logger.log('Meta token refreshed successfully');
        return data.access_token;
      }

      this.logger.warn('Meta token refresh returned no access_token');
      return null;
    } catch (err) {
      const errorMsg = this.extractMetaError(err);
      this.logger.error(`Token refresh failed: ${errorMsg}`);
      return null;
    }
  }

  /**
   * Atualiza o token em memória (usado pelo TokenManagerService).
   */
  updateAccessToken(newToken: string): void {
    this.accessToken = newToken;
    this.logger.log('In-memory access token updated');
  }

  private extractMetaError(error: unknown): string {
    if (error instanceof AxiosError && error.response?.data) {
      const metaError = (error.response.data as IMetaErrorBody).error;
      if (metaError) {
        return `Meta API Error ${metaError.code ?? ''}: ${metaError.message ?? 'Unknown'} (type: ${metaError.type ?? 'unknown'})`;
      }
      return `Meta API Error: ${JSON.stringify(error.response.data)}`;
    }
    if (error instanceof Error) return error.message;
    return 'Unknown error calling Meta API';
  }
}
