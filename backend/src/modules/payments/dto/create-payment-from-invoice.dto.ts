import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreatePaymentFromInvoiceDto {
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
    example: 'Pembayaran invoice melalui transfer bank',
    description: 'Catatan pembayaran',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
