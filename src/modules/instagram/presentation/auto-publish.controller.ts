import { Controller, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { AutoPublishService } from '../application/auto-publish.service.js';

@Controller('instagram/publish')
export class AutoPublishController {
  constructor(private readonly autoPublishService: AutoPublishService) {}

  @Post('force')
  @HttpCode(HttpStatus.OK)
  async forcePublish(): Promise<{ message: string }> {
    await this.autoPublishService.handleCron();
    return { message: 'Maestro acionado manualmente com sucesso. Verifique os logs.' };
  }
}
