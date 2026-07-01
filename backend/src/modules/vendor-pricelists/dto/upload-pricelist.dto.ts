import { IsOptional, IsString, IsUUID } from 'class-validator';

export class UploadPricelistDto {
  @IsUUID()
  vendorId: string;

  @IsOptional()
  @IsString()
  note?: string;
}
