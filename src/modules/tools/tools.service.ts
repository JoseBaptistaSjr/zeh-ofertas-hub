import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import axios from 'axios';
import * as cheerio from 'cheerio';
import {
  assertAllowedScrapeUrl,
  DisallowedUrlError,
} from './application/url-allowlist';

const MAX_REDIRECTS = 5;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const CACHE_PREFIX = 'tools:extract-image:';
const SUCCESS_TTL_MS = 6 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 10 * 60 * 1000;

interface IFetchResult {
  status: number;
  html: string;
}

export interface ExtractImageResult {
  imageUrl: string | null;
  originalPrice: number | null;
  status: 'SUCCESS' | 'NOT_FOUND' | 'BLOCKED';
}

export interface ExtractImageBatchItem extends ExtractImageResult {
  link: string;
}

@Injectable()
export class ToolsService {
  private readonly logger = new Logger(ToolsService.name);
  private readonly userAgent =
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
  private readonly googlebotAgent =
    'Googlebot/2.1 (+http://www.google.com/bot.html)';

  constructor(@Inject(CACHE_MANAGER) private readonly cacheManager: Cache) {}

  async extractImage(link: string): Promise<ExtractImageResult> {
    // Defesa em profundidade: o DTO já valida, mas o service nunca acessa
    // uma URL fora da allowlist, venha de onde vier.
    assertAllowedScrapeUrl(link);

    const cacheKey = CACHE_PREFIX + link;
    const cached = await this.cacheManager.get<ExtractImageResult>(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await this.scrape(link);
    const ttl = result.status === 'SUCCESS' ? SUCCESS_TTL_MS : FAILURE_TTL_MS;
    await this.cacheManager.set(cacheKey, result, ttl);
    return result;
  }

  /**
   * GET seguindo redirects MANUALMENTE: cada salto é validado contra a
   * allowlist antes da próxima requisição (axios com maxRedirects seguiria
   * um redirect para um host interno sem perguntar).
   * Retorna null se algum salto sair da allowlist.
   */
  private async fetchHtml(
    link: string,
    userAgent: string,
  ): Promise<IFetchResult | null> {
    let current = assertAllowedScrapeUrl(link);

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await axios.get<string>(current.toString(), {
        headers: { 'User-Agent': userAgent },
        timeout: REQUEST_TIMEOUT_MS,
        maxRedirects: 0,
        maxContentLength: MAX_RESPONSE_BYTES,
        responseType: 'text',
        validateStatus: () => true,
      });

      const location = response.headers?.location as string | undefined;
      if (response.status >= 300 && response.status < 400 && location) {
        try {
          current = assertAllowedScrapeUrl(
            new URL(location, current).toString(),
          );
        } catch (err) {
          if (err instanceof DisallowedUrlError) {
            this.logger.warn(`Redirect bloqueado: ${link} → ${err.url}`);
            return null;
          }
          throw err;
        }
        continue;
      }

      return { status: response.status, html: response.data };
    }

    this.logger.warn(`Redirects demais (> ${MAX_REDIRECTS}): ${link}`);
    return null;
  }

  private async scrape(link: string): Promise<ExtractImageResult> {
    const blocked: ExtractImageResult = {
      imageUrl: null,
      originalPrice: null,
      status: 'BLOCKED',
    };

    try {
      const response = await this.fetchHtml(link, this.userAgent);

      if (!response || response.status !== 200) {
        return blocked;
      }

      // Normaliza o HTML para remover variações de encoding antes das regex
      const html = response.html
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&#34;/g, '"')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
        .replace(/\\\//g, '/')
        .replace(/\\u002F/g, '/')
        .replace(/\\u0026/g, '&');

      // ── Imagem limpa via Regex ─────────────────────────────
      // Shopee injeta JSON com array de hashes de imagem no HTML
      let cleanImageUrl: string | null = null;
      const imgMatch = html.match(/"images"\s*:\s*\[\s*"([a-f0-9]{32,})"/i);
      if (imgMatch) {
        cleanImageUrl = `https://cf.shopee.com.br/file/${imgMatch[1]}`;
      }

      // ── Preço original via Regex (múltiplos fallbacks) ─────
      let originalPrice: number | null = null;
      const pricePatterns = [
        /"price_before_discount"\s*:\s*(\d+)/,
        /"price_max_before_discount"\s*:\s*(\d+)/,
        /"price_max"\s*:\s*(\d+)/,
      ];
      for (const pattern of pricePatterns) {
        const match = html.match(pattern);
        if (match) {
          const raw = parseInt(match[1], 10);
          if (raw > 0) {
            originalPrice = raw / 100000;
            break;
          }
        }
      }

      // ── Fallback cheerio para og:image ─────────────────────
      let ogImageUrl: string | null = null;
      if (!cleanImageUrl) {
        const $ = cheerio.load(html);
        ogImageUrl =
          $('meta[property="og:image"]').attr('content') ??
          $('meta[name="og:image"]').attr('content') ??
          $('link[rel="image_src"]').attr('href') ??
          null;
      }

      // ── Debug: log contexto quando ambas as regex falham ───
      if (!cleanImageUrl && !originalPrice) {
        const imgContext = html.indexOf('"images"');
        const priceContext = html.indexOf('price_before_discount');
        console.log(`[Scraper] Regex falhou para: ${link}`);
        if (imgContext > -1) {
          console.log(
            `[Scraper] images context: ...${html.substring(imgContext, imgContext + 200)}...`,
          );
        }
        if (priceContext > -1) {
          console.log(
            `[Scraper] price context: ...${html.substring(priceContext, priceContext + 100)}...`,
          );
        } else {
          console.log('[Scraper] price_before_discount não encontrado no HTML');
        }

        // ── Segunda estratégia: Googlebot UA → schema.org ───
        try {
          const googleResponse = await this.fetchHtml(
            link,
            this.googlebotAgent,
          );

          if (googleResponse && googleResponse.status === 200) {
            const gHtml = googleResponse.html;

            // Schema.org price extraction
            if (!originalPrice) {
              const schemaPrice = gHtml.match(
                /"price"\s*:\s*"(\d+(?:\.\d{1,2})?)"/,
              );
              if (schemaPrice) {
                const parsed = parseFloat(schemaPrice[1]);
                if (parsed > 0) {
                  originalPrice = parsed;
                  console.log(
                    `[Scraper] Price from schema.org: R$ ${originalPrice}`,
                  );
                }
              }
            }

            // Schema.org image fallback
            if (!cleanImageUrl && !ogImageUrl) {
              const $ = cheerio.load(gHtml);
              ogImageUrl =
                $('meta[property="og:image"]').attr('content') ??
                $('link[rel="image_src"]').attr('href') ??
                null;
              if (ogImageUrl) {
                console.log(
                  `[Scraper] Image from Googlebot: ${ogImageUrl.substring(0, 80)}...`,
                );
              }
            }
          }
        } catch {
          // Silencioso — Googlebot é fallback best-effort
        }
      }

      const imageUrl = cleanImageUrl || ogImageUrl || null;
      return {
        imageUrl,
        originalPrice,
        status: imageUrl || originalPrice ? 'SUCCESS' : 'NOT_FOUND',
      };
    } catch {
      return blocked;
    }
  }

  async extractImageBatch(links: string[]): Promise<ExtractImageBatchItem[]> {
    const results: ExtractImageBatchItem[] = [];

    for (const link of links) {
      const result = await this.extractImage(link);
      results.push({ link, ...result });

      if (results.length < links.length) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    return results;
  }
}
