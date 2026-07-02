import { ApiPropertyOptional } from '@nestjs/swagger';
import { VendorPaymentMethod } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreateVendorPaymentFromVendorBillDto {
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
    example: 'Pembayaran tagihan vendor melalui transfer bank',
    description: 'Catatan pembayaran vendor',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
