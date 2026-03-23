import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { Public } from '../../shared/decorators/public.decorator';

@Controller()
export class HealthController {
  @Public()
  @Get('health')
  @HttpCode(HttpStatus.OK)
  check(): { status: string; timestamp: string } {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
