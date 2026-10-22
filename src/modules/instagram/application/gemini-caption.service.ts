import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import {
  geminiText,
  IGeminiGenerateContentResponse,
} from '../../../shared/integrations/gemini-response.interface';

const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

@Injectable()
export class GeminiCaptionService {
  private readonly logger = new Logger(GeminiCaptionService.name);
  private readonly apiKey: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly config: ConfigService,
  ) {
    // Sem key, não há chamada ao Gemini: usa a legenda de fallback (modo demo)
    this.apiKey = this.config.get<string>('GEMINI_API_KEY', '').trim();
    if (!this.apiKey) {
      this.logger.warn(
        'Gemini desligado (modo demo): defina GEMINI_API_KEY; legendas usarão o texto padrão',
      );
    }
  }

  async generateReelCaption(
    productName: string,
    oldPrice: number,
    newPrice: number,
    affiliateLink: string,
  ): Promise<string> {
    if (!this.apiKey) {
      return this.buildFallback(productName, oldPrice, newPrice, affiliateLink);
    }

    const systemPrompt = `Você é um copywriter viral especializado em Instagram Reels de ofertas e promoções.

REGRAS ABSOLUTAS:
- Responda APENAS com o texto da legenda, sem explicações
- PROIBIDO usar Markdown: zero asteriscos (**), hashes (##), underscores (_) ou qualquer formatação
- Texto plano com emojis apenas
- Inclua gatilhos de urgência e escassez (ex: "Corre que vai esgotar", "Bug no preço", "Preço de erro")
- OBRIGATÓRIO incluir o link de afiliado EXATO no texto: ${affiliateLink}
- Inclua de 3 a 5 hashtags relevantes no final (ex: #achadinhos #promocao #ofertasdozeh #desconto)
- Máximo 2200 caracteres (limite do Instagram)
- Comece com emoji chamativo (🚨, 🔥, ⚡)
- Mencione o preço antigo e o novo para criar contraste`;

    const userPrompt = `Crie uma legenda de Reels para:
Produto: ${productName}
Preço antigo: R$ ${oldPrice.toFixed(2)}
Preço novo: R$ ${newPrice.toFixed(2)}
Link: ${affiliateLink}`;

    try {
      const response =
        await this.httpService.axiosRef.post<IGeminiGenerateContentResponse>(
          `${GEMINI_API_URL}?key=${this.apiKey}`,
          {
            contents: [
              {
                parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
              },
            ],
          },
        );

      const text = geminiText(response.data);

      if (text && text.trim()) {
        return text.trim();
      }

      this.logger.error('Gemini returned empty caption, using fallback');
      return this.buildFallback(productName, oldPrice, newPrice, affiliateLink);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`generateReelCaption failed: ${message}`);
      return this.buildFallback(productName, oldPrice, newPrice, affiliateLink);
    }
  }

  private buildFallback(
    productName: string,
    oldPrice: number,
    newPrice: number,
    affiliateLink: string,
  ): string {
    const discount = Math.round((1 - newPrice / oldPrice) * 100);
    return (
      `🔥 OFERTA IMPERDÍVEL!\n\n` +
      `${productName}\n\n` +
      `De R$ ${oldPrice.toFixed(2)} por apenas R$ ${newPrice.toFixed(2)} (${discount}% OFF!)\n\n` +
      `⚡ Corre que o estoque é limitado!\n\n` +
      `🔗 Garanta o seu: ${affiliateLink}\n\n` +
      `#achadinhos #promocao #ofertasdozeh #desconto`
    );
  }
}
