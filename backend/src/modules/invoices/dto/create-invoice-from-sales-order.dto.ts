import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateInvoiceFromSalesOrderDto {
  @ApiPropertyOptional({
    example: '2026-07-30',
    description: 'Tanggal jatuh tempo invoice',
  })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({
    example: 'Invoice dibuat dari sales order yang sudah confirmed',
    description: 'Catatan tambahan invoice',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
