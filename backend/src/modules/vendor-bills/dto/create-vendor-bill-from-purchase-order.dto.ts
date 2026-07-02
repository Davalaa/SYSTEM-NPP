import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateVendorBillFromPurchaseOrderDto {
  @ApiPropertyOptional({
    example: '2026-07-30',
    description: 'Tanggal jatuh tempo vendor bill',
  })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({
    example: 'Tagihan vendor dibuat dari purchase order yang sudah received',
    description: 'Catatan tambahan vendor bill',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
