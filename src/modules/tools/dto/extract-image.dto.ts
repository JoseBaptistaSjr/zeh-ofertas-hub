import { IsNotEmpty, IsString } from 'class-validator';

export class ExtractImageDto {
  @IsString()
  @IsNotEmpty()
  link: string;
}

export class ExtractImageBatchDto {
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  links: string[];
}
