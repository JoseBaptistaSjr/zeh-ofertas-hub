import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import { pipeline } from 'stream/promises';
import { IVideoStorage } from '../../domain/video-storage.interface';

@Injectable()
export class LocalVideoStorageService implements IVideoStorage {
  readonly isEnabled = true;
  private readonly logger = new Logger(LocalVideoStorageService.name);
  private readonly storageDir: string;
  private readonly appUrl: string;

  constructor(private readonly config: ConfigService) {
    this.storageDir = path.resolve(
      process.cwd(),
      config.get<string>('TEMP_REELS_DIR', 'temp-reels'),
    );
    this.appUrl = config.get<string>('APP_URL', 'http://localhost:3000');

    if (!fs.existsSync(this.storageDir)) {
      fs.mkdirSync(this.storageDir, { recursive: true });
    }
  }

  async downloadAndStore(videoUrl: string, filename: string): Promise<string> {
    const dest = path.join(this.storageDir, filename);
    this.logger.log(`Downloading video → ${dest}`);

    const response = await axios.get<NodeJS.ReadableStream>(videoUrl, {
      responseType: 'stream',
      timeout: 60_000,
    });

    const writer = fs.createWriteStream(dest);
    await pipeline(response.data, writer);

    this.logger.log(`Download complete: ${filename}`);
    return `${this.appUrl}/temp-reels/${filename}`;
  }

  async cleanup(publicUrl: string): Promise<void> {
    // basename: a chave é o último segmento da URL e nunca sai da pasta
    const filename = path.basename(new URL(publicUrl).pathname);
    const filePath = path.join(this.storageDir, filename);
    await fs.promises.unlink(filePath).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== 'ENOENT') throw err;
    });
  }

  getPublicPath(filename: string): string {
    return `/temp-reels/${filename}`;
  }
}
