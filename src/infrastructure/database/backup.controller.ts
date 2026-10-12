import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { BackupService } from './backup.service';

@ApiTags('Admin')
@ApiBearerAuth('JWT')
@Controller('admin/backup')
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  @ApiOperation({
    summary: 'Forçar backup do banco de dados para Cloudflare R2',
  })
  @Post('force')
  @HttpCode(HttpStatus.OK)
  async forceBackup(): Promise<{ key: string; tables: string[] }> {
    return this.backupService.forceBackup();
  }
}
