import { Inject, Injectable } from '@nestjs/common';
import { Offer } from '../../domain/offer.entity';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { OfferCategory } from '../../domain/offer-category.enum';
import { OfferStatus } from '../../domain/offer-status.enum';
import { OfferStore } from '../../domain/offer-store.enum';
import { GeminiCategorizationService } from '../services/gemini-categorization.service';
import type { ImportCsvResult } from './import-offers-csv.use-case';

// Supports formats: "1.206,01", "19,99", "9,3mil"
function parseShopeePrice(raw: string): number {
  if (!raw) return 0;

  const cleaned = raw.trim().replace(/R\$\s*/i, '');

  const milMatch = cleaned.match(/^([\d.,]+)\s*mil$/i);
  if (milMatch) {
    const numStr = milMatch[1].replace('.', '').replace(',', '.');
    return parseFloat(numStr) * 1000;
  }

  // Format: "1.206,01" (Brazilian thousands separator + decimal comma)
  if (/^\d{1,3}(\.\d{3})*(,\d+)?$/.test(cleaned)) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
  }

  // Format: "19,99" (decimal comma only)
  if (/^\d+(,\d+)?$/.test(cleaned)) {
    return parseFloat(cleaned.replace(',', '.'));
  }

  // Fallback: try standard float
  return parseFloat(cleaned) || 0;
}

function parseCsvRow(line: string, separator: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === separator && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

@Injectable()
export class ImportShopeeOffersCsvUseCase {
  constructor(
    @Inject(OFFERS_REPOSITORY)
    private readonly offersRepository: IOffersRepository,
    private readonly geminiService: GeminiCategorizationService,
  ) {}

  async execute(buffer: Buffer): Promise<ImportCsvResult> {
    const batchId = crypto.randomUUID();
    const content = buffer.toString('utf-8');
    const lines = content
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0);

    if (lines.length < 2) {
      return {
        imported: 0,
        failed: 0,
        errors: ['Empty or invalid CSV file'],
        batchId,
      };
    }

    // Shopee CSV uses comma separator
    const separator = ',';
    const headers = parseCsvRow(lines[0], separator).map((h) => h.trim());

    // Expected headers: Item Id, Item Name, Price, Sales, Shop Name, Commission Rate, Commission, Product Link, Offer Link
    const headerMap: Record<string, number> = {};
    headers.forEach((h, idx) => {
      headerMap[h.toLowerCase()] = idx;
    });

    let imported = 0;
    let failed = 0;
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;

      try {
        const values = parseCsvRow(line, separator);

        const getField = (key: string): string => {
          const idx = headerMap[key.toLowerCase()];
          return idx !== undefined ? (values[idx] ?? '').trim() : '';
        };

        const title = getField('item name');
        const priceRaw = getField('price');
        const offerLink = getField('offer link') || getField('product link');

        if (!title || !offerLink) {
          throw new Error(
            `Row ${i}: missing required fields (Item Name, Offer Link)`,
          );
        }

        const discountedPrice = parseShopeePrice(priceRaw);

        const category: OfferCategory =
          await this.geminiService.categorize(title);

        const now = new Date();
        const offer = new Offer({
          id: crypto.randomUUID(),
          title,
          discountedPrice,
          originalPrice: discountedPrice,
          link: offerLink,
          imageUrl: '',
          store: OfferStore.SHOPEE,
          status: OfferStatus.ACTIVE,
          category,
          importBatch: batchId,
          createdAt: now,
          updatedAt: now,
        });

        await this.offersRepository.save(offer);
        imported++;
      } catch (err) {
        failed++;
        errors.push(
          err instanceof Error ? err.message : `Row ${i}: unknown error`,
        );
      }
    }

    return { imported, failed, errors, batchId };
  }
}
