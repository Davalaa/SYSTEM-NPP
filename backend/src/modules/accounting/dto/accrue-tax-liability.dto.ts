import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

// PPH_29 SENGAJA tidak ada di sini: kurang bayar tahunan itu derivasi
// otomatis dari Settlement Tahunan PPh Badan (lihat
// accountingService.confirmAnnualTaxSettlement), bukan input manual di
// sini — supaya nilainya konsisten dengan hasil netting Pajak Kini vs
// Pajak Dimuka PPh 22/23/25.
//
// PPH_25 ADA di sini (sempat dihapus, dikembalikan lagi 2026-08-06 setelah
// diskusi finance) — akrualnya masuk ke Pajak Dimuka PPh 25 (bukan beban),
// lalu pas dibayar lewat Pengeluaran Manual (Dr Utang Pajak / Cr Bank),
// Utang Pajak Pasal 25 balik ke nol karena sisi kreditnya persis dari
// akrual di sini.
export const TAX_LIABILITY_TYPES = ['PPH_21', 'PPH_23', 'PPH_25', 'PPH_4A2', 'PBB'] as const;
export type TaxLiabilityType = (typeof TAX_LIABILITY_TYPES)[number];

export class AccrueTaxLiabilityDto {
  @ApiProperty({
    enum: TAX_LIABILITY_TYPES,
    description: 'Jenis pajak yang diakui kewajibannya (sesuai hitungan manual/Coretax finance)',
  })
  @IsIn(TAX_LIABILITY_TYPES)
  taxType: TaxLiabilityType;

  @ApiProperty({ description: 'Jumlah kewajiban pajak yang diakui' })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ description: 'Catatan, mis. periode/masa pajak' })
  @IsOptional()
  @IsString()
  note?: string;
}
