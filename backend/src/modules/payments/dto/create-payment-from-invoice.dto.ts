import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';

export class CreatePaymentFromInvoiceDto {
  @ApiPropertyOptional({
    example: 500000,
    description:
      'Jumlah pembayaran. Jika tidak diisi, akan dianggap melunasi seluruh sisa tagihan invoice',
  })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  amount?: number;

  @ApiPropertyOptional({
    example: '2026-07-30',
    description: 'Tanggal pembayaran',
  })
  @IsOptional()
  @IsDateString()
  paymentDate?: string;

  @ApiPropertyOptional({
    enum: PaymentMethod,
    example: PaymentMethod.BANK_TRANSFER,
    description: 'Metode pembayaran',
  })
  @IsOptional()
  @IsEnum(PaymentMethod)
  method?: PaymentMethod;

  @ApiPropertyOptional({
    example: 'uuid-akun-kas-bank',
    description: 'ID akun Kas/Bank spesifik (dari COA) untuk jurnal otomatis. Jika tidak diisi, default ke Bank BNI.',
  })
  @IsOptional()
  @IsString()
  cashBankAccountId?: string;

  @ApiPropertyOptional({
    example: 'Pembayaran invoice melalui transfer bank',
    description: 'Catatan pembayaran',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
