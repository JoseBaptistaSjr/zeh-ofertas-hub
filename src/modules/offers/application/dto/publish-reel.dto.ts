import { IsNotEmpty, IsString, IsUrl } from 'class-validator';

export class PublishReelDto {
  @IsNotEmpty()
  @IsString()
  @IsUrl()
  videoUrl: string;
}
