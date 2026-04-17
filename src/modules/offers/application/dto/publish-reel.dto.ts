import { IsNotEmpty, IsString, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PublishReelDto {
  @ApiProperty({ example: 'https://exemplo.com/video.mp4' })
  @IsNotEmpty()
  @IsString()
  @IsUrl()
  videoUrl: string;
}
