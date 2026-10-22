import { Inject, Injectable } from '@nestjs/common';
import { Offer } from '../../domain/offer.entity';
import type { IOffersRepository } from '../../domain/offers-repository.interface';
import { OFFERS_REPOSITORY } from '../../domain/offers-repository.interface';
import { OfferCategory } from '../../domain/offer-category.enum';
import { OfferStatus } from '../../domain/offer-status.enum';
import { OfferStore } from '../../domain/offer-store.enum';
import { GeminiCategorizationService } from '../services/gemini-categorization.service';

export interface ImportCsvResult {
  imported: number;
  failed: number;
  errors: string[];
  batchId: string;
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

function detectSeparator(headerLine: string): string {
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  return semicolonCount > commaCount ? ';' : ',';
}

@Injectable()
export class ImportOffersCsvUseCase {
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

    const separator = detectSeparator(lines[0]);
    const headers = parseCsvRow(lines[0], separator).map((h) =>
      h.toLowerCase().trim(),
    );

    let imported = 0;
    let failed = 0;
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;

      try {
        const values = parseCsvRow(line, separator);
        const row: Record<string, string> = {};
        headers.forEach((header, idx) => {
          row[header] = values[idx] ?? '';
        });

        const title = row['title'];
        const discountedPriceStr =
          row['discountedprice'] ?? row['discounted_price'] ?? row['price'];
        const originalPriceStr = row['originalprice'] ?? row['original_price'];
        const link = row['link'];
        const storeStr = (row['store'] ?? '').toUpperCase();
        const statusStr = (row['status'] ?? 'ACTIVE').toUpperCase();

        if (!title || !discountedPriceStr || !link || !storeStr) {
          throw new Error(
            `Row ${i}: missing required fields (title, discountedPrice, link, store)`,
          );
        }

        const discountedPrice = parseFloat(discountedPriceStr);
        const originalPrice = originalPriceStr
          ? parseFloat(originalPriceStr)
          : discountedPrice;

        if (isNaN(discountedPrice)) {
          throw new Error(
            `Row ${i}: invalid discountedPrice "${discountedPriceStr}"`,
          );
        }

        if (!Object.values(OfferStore).includes(storeStr as OfferStore)) {
          throw new Error(`Row ${i}: invalid store "${storeStr}"`);
        }

        const categoryStr = (row['category'] ?? '').toUpperCase();
        let category: OfferCategory;
        if (
          categoryStr &&
          Object.values(OfferCategory).includes(categoryStr as OfferCategory)
        ) {
          category = categoryStr as OfferCategory;
        } else {
          category = await this.geminiService.categorize(title);
        }

        const now = new Date();
        const offer = new Offer({
          id: crypto.randomUUID(),
          title,
          discountedPrice,
          originalPrice,
          link,
          imageUrl: row['imageurl'] ?? row['image_url'] ?? '',
          store: storeStr as OfferStore,
          status: Object.values(OfferStatus).includes(statusStr as OfferStatus)
            ? (statusStr as OfferStatus)
            : OfferStatus.ACTIVE,
          category,
          importBatch: batchId,
          couponCode: row['couponcode'] ?? row['coupon_code'] ?? undefined,
          expiresAt:
            (row['expiresat'] ?? row['expires_at'])
              ? new Date(row['expiresat'] ?? row['expires_at'])
              : undefined,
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
