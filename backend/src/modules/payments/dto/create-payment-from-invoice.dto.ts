import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';

export const PPH_WITHHELD_TYPES = ['PPH_22', 'PPH_23'] as const;
export type PphWithheldType = (typeof PPH_WITHHELD_TYPES)[number];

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

  @ApiPropertyOptional({
    enum: PPH_WITHHELD_TYPES,
    description:
      'Jenis PPh yang dipotong customer langsung dari pembayaran ini (mis. proyek pemerintah). Kalau diisi, selisihnya masuk ke Pajak Dimuka, bukan dianggap piutang belum lunas.',
  })
  @IsOptional()
  @IsIn(PPH_WITHHELD_TYPES)
  pphWithheldType?: PphWithheldType;

  @ApiPropertyOptional({
    example: 20000,
    description: 'Jumlah yang dipotong customer sebagai PPh 22/23',
  })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  pphWithheldAmount?: number;
}
