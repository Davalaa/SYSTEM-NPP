import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CreatePurchaseOrderFromPrDto {
  @ApiProperty({
    example: 'isi-vendor-id-di-sini',
    description: 'ID vendor yang dipilih untuk purchase order',
  })
  @IsString()
  vendorId: string;

  @ApiPropertyOptional({
    example: 'PO dibuat dari purchase request yang sudah approved',
    description: 'Catatan tambahan purchase order',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
