import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { OfferCategory } from '../../domain/offer-category.enum';
import {
  geminiText,
  IGeminiGenerateContentResponse,
} from '../../../../shared/integrations/gemini-response.interface';

@Injectable()
export class GeminiCategorizationService {
  private readonly apiKey: string;
  private readonly apiUrl =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.apiKey = this.configService.get<string>('GEMINI_API_KEY', '');
  }

  async categorize(
    title: string,
    description?: string,
  ): Promise<OfferCategory> {
    if (!this.apiKey) {
      return OfferCategory.OTHER;
    }

    const productInfo = description ? `${title} - ${description}` : title;
    const prompt = `Categorize this product into exactly one of these categories: TECH, HOME, SMARTPHONES, AUDIO, BEAUTY, OTHER.\nProduct: ${productInfo}\nReply with just the category name, nothing else.`;

    try {
      const response = await firstValueFrom(
        this.httpService.post<IGeminiGenerateContentResponse>(
          `${this.apiUrl}?key=${this.apiKey}`,
          {
            contents: [
              {
                parts: [{ text: prompt }],
              },
            ],
          },
        ),
      );

      const text = geminiText(response.data)?.trim().toUpperCase() ?? '';

      const validCategories = Object.values(OfferCategory) as string[];
      if (validCategories.includes(text)) {
        return text as OfferCategory;
      }

      return OfferCategory.OTHER;
    } catch {
      return OfferCategory.OTHER;
    }
  }
}
