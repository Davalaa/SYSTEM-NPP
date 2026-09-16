import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateInvoiceFromSalesOrderDto {
  @ApiPropertyOptional({
    example: '2026-07-30',
    description: 'Tanggal jatuh tempo invoice',
  })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({
    example: '2026-07-01',
    description: 'Tanggal surat pengantar tagihan (default hari ini)',
  })
  @IsOptional()
  @IsDateString()
  invoiceDate?: string;

  @ApiPropertyOptional({
    example: 'Bapak/Ibu Pimpinan PT Mandala Medika Sakti.',
    description: 'Salutation "Kepada Yth" di surat pengantar tagihan',
  })
  @IsOptional()
  @IsString()
  recipientName?: string;

  @ApiPropertyOptional({
    example: 'Tagihan Pembayaran',
    description: 'Perihal surat pengantar tagihan',
  })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiPropertyOptional({
    example: 50000,
    description: 'Biaya ekspedisi/ongkir yang ditambahkan ke total invoice',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  shippingCost?: number;

  @ApiPropertyOptional({
    example: 'Invoice dibuat dari sales order yang sudah confirmed',
    description: 'Catatan tambahan invoice',
  })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({
    description: 'Teks pengantar di awal surat',
  })
  @IsOptional()
  @IsString()
  introText?: string;

  @ApiPropertyOptional({
    description: 'Kondisi Pembayaran',
  })
  @IsOptional()
  @IsString()
  paymentConditions?: string;
}
