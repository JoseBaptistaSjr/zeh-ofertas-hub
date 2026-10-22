import { Controller, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AutoPublishService } from '../application/auto-publish.service.js';

@ApiTags('Instagram')
@ApiBearerAuth('JWT')
@Controller('instagram/publish')
export class AutoPublishController {
  constructor(private readonly autoPublishService: AutoPublishService) {}

  @ApiOperation({ summary: 'Forçar execução do Maestro (auto-publish)' })
  @Post('force')
  @HttpCode(HttpStatus.OK)
  async forcePublish(): Promise<{ message: string }> {
    await this.autoPublishService.runNow();
    return {
      message: 'Maestro acionado manualmente com sucesso. Verifique os logs.',
    };
  }
}
