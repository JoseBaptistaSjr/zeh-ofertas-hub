import { Injectable } from '@nestjs/common';
import axios from 'axios';
import * as cheerio from 'cheerio';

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
  private readonly cache = new Map<string, ExtractImageResult>();
  private readonly userAgent =
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
  private readonly googlebotAgent =
    'Googlebot/2.1 (+http://www.google.com/bot.html)';

  async extractImage(link: string): Promise<ExtractImageResult> {
    if (this.cache.has(link)) {
      return this.cache.get(link)!;
    }

    try {
      const response = await axios.get(link, {
        headers: { 'User-Agent': this.userAgent },
        timeout: 8000,
        maxRedirects: 5,
        validateStatus: () => true,
      });

      if (response.status !== 200) {
        const blocked: ExtractImageResult = { imageUrl: null, originalPrice: null, status: 'BLOCKED' };
        this.cache.set(link, blocked);
        return blocked;
      }

      // Normaliza o HTML para remover variações de encoding antes das regex
      const html = (response.data as string)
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
        const imgContext   = html.indexOf('"images"');
        const priceContext = html.indexOf('price_before_discount');
        console.log(`[Scraper] Regex falhou para: ${link}`);
        if (imgContext > -1) {
          console.log(`[Scraper] images context: ...${html.substring(imgContext, imgContext + 200)}...`);
        }
        if (priceContext > -1) {
          console.log(`[Scraper] price context: ...${html.substring(priceContext, priceContext + 100)}...`);
        } else {
          console.log('[Scraper] price_before_discount não encontrado no HTML');
        }

        // ── Segunda estratégia: Googlebot UA → schema.org ───
        try {
          const googleResponse = await axios.get(link, {
            headers: { 'User-Agent': this.googlebotAgent },
            timeout: 8000,
            maxRedirects: 5,
            validateStatus: () => true,
          });

          if (googleResponse.status === 200) {
            const gHtml = googleResponse.data as string;

            // Schema.org price extraction
            if (!originalPrice) {
              const schemaPrice = gHtml.match(/"price"\s*:\s*"(\d+(?:\.\d{1,2})?)"/);
              if (schemaPrice) {
                const parsed = parseFloat(schemaPrice[1]);
                if (parsed > 0) {
                  originalPrice = parsed;
                  console.log(`[Scraper] Price from schema.org: R$ ${originalPrice}`);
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
                console.log(`[Scraper] Image from Googlebot: ${ogImageUrl.substring(0, 80)}...`);
              }
            }
          }
        } catch {
          // Silencioso — Googlebot é fallback best-effort
        }
      }

      const imageUrl = cleanImageUrl || ogImageUrl || null;
      const result: ExtractImageResult = {
        imageUrl,
        originalPrice,
        status: imageUrl || originalPrice ? 'SUCCESS' : 'NOT_FOUND',
      };

      this.cache.set(link, result);
      return result;

    } catch {
      const blocked: ExtractImageResult = { imageUrl: null, originalPrice: null, status: 'BLOCKED' };
      this.cache.set(link, blocked);
      return blocked;
    }
  }

  async extractImageBatch(links: string[]): Promise<ExtractImageBatchItem[]> {
    const results: ExtractImageBatchItem[] = [];

    for (const link of links) {
      const result = await this.extractImage(link);
      results.push({ link, ...result });

      if (results.length < links.length) {
        await new Promise(resolve => setTimeout(resolve, 300));
      }
    }

    return results;
  }
}
