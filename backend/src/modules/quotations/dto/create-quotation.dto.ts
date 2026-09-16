import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateQuotationItemDto {
  @ApiProperty({
    example: 'product-uuid-here',
  })
  @IsString()
  productId: string;

  @ApiPropertyOptional({
    example: 'Pcs',
  })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiProperty({
    example: 2,
  })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiProperty({
    example: 150000,
  })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({
    example: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiPropertyOptional({
    example: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number;
}

export class CreateQuotationDto {
  @ApiProperty({
    example: 'customer-uuid-here',
  })
  @IsString()
  customerId: string;

  @ApiPropertyOptional({
    example: 'Bapak/Ibu Pimpinan PT Mandala Medika Sakti.',
    description:
      'Salutation "Kepada Yth" di surat. Default dari nama customer kalau kosong.',
  })
  @IsOptional()
  @IsString()
  recipientName?: string;

  @ApiPropertyOptional({
    example: 'Penawaran Harga Obat-Obatan',
    description: 'Perihal surat penawaran harga',
  })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiPropertyOptional({
    example: '2026-06-25',
    description: 'Tanggal surat penawaran (default hari ini)',
  })
  @IsOptional()
  @IsDateString()
  quotationDate?: string;

  @ApiPropertyOptional({
    example: '2026-07-01',
  })
  @IsOptional()
  @IsDateString()
  validUntil?: string;

  @ApiPropertyOptional({
    example: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiPropertyOptional({
    example: 11,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  tax?: number;

  @ApiPropertyOptional({
    example: 'Penawaran untuk customer rumah sakit',
  })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({
    example: 'Bersama ini kami PT NUSA PHARMA PERSADA...',
    description: 'Teks pengantar di awal surat',
  })
  @IsOptional()
  @IsString()
  introText?: string;

  @ApiPropertyOptional({
    example: '1. Harga sudah termasuk PPN 11%.\n2. Seluruh harga dapat berubah sewaktu-waktu.',
    description: 'Kondisi penawaran',
  })
  @IsOptional()
  @IsString()
  offerConditions?: string;

  @ApiProperty({
    type: [CreateQuotationItemDto],
    example: [
      {
        productId: 'product-uuid-here',
        quantity: 2,
        price: 150000,
        discount: 0,
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuotationItemDto)
  items: CreateQuotationItemDto[];
}
