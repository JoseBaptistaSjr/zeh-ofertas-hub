import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ToolsService,
  ExtractImageResult,
  ExtractImageBatchItem,
} from './tools.service';
import { ExtractImageDto, ExtractImageBatchDto } from './dto/extract-image.dto';

@Controller('tools')
export class ToolsController {
  constructor(private readonly toolsService: ToolsService) {}

  @Post('extract-image')
  @HttpCode(HttpStatus.OK)
  async extractImage(
    @Body() dto: ExtractImageDto,
  ): Promise<ExtractImageResult> {
    return this.toolsService.extractImage(dto.link);
  }

  @Post('extract-image-batch')
  @HttpCode(HttpStatus.OK)
  async extractImageBatch(
    @Body() dto: ExtractImageBatchDto,
  ): Promise<{ results: ExtractImageBatchItem[] }> {
    const results = await this.toolsService.extractImageBatch(dto.links);
    return { results };
  }
}
