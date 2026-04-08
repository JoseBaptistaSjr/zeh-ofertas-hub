import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { BackupService } from './backup.service';

@Controller('admin/backup')
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  @Post('force')
  @HttpCode(HttpStatus.OK)
  async forceBackup(): Promise<{ key: string; tables: string[] }> {
    return this.backupService.forceBackup();
  }
}
