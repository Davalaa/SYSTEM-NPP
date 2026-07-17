import { ApiPropertyOptional } from '@nestjs/swagger';
import { VendorPaymentMethod } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';

export class CreateVendorPaymentFromVendorBillDto {
  @ApiPropertyOptional({
    example: 500000,
    description:
      'Jumlah pembayaran. Jika tidak diisi, akan dianggap melunasi seluruh sisa tagihan vendor bill',
  })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  amount?: number;

  @ApiPropertyOptional({
    example: '2026-07-30',
    description: 'Tanggal pembayaran vendor',
  })
  @IsOptional()
  @IsDateString()
  paymentDate?: string;

  @ApiPropertyOptional({
    enum: VendorPaymentMethod,
    example: VendorPaymentMethod.BANK_TRANSFER,
    description: 'Metode pembayaran vendor',
  })
  @IsOptional()
  @IsEnum(VendorPaymentMethod)
  method?: VendorPaymentMethod;

  @ApiPropertyOptional({
    example: 'uuid-akun-kas-bank',
    description: 'ID akun Kas/Bank spesifik (dari COA) untuk jurnal otomatis. Jika tidak diisi, default ke Bank BNI.',
  })
  @IsOptional()
  @IsString()
  cashBankAccountId?: string;

  @ApiPropertyOptional({
    example: 'Pembayaran tagihan vendor melalui transfer bank',
    description: 'Catatan pembayaran vendor',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
