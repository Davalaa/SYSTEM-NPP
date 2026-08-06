import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

// PPH_25 dan PPH_29 SENGAJA tidak ada di sini lagi:
// - PPh 25 (angsuran bulanan) sekarang langsung dicatat via Pengeluaran
//   Manual dengan akun Pajak Dimuka PPh 25 (16030000) — itu prepayment
//   (aset), bukan beban/kewajiban yang perlu diakru duluan.
// - PPh 29 (kurang bayar tahunan) sekarang derivasi otomatis dari
//   Settlement Tahunan PPh Badan (lihat accountingService.confirmAnnualTaxSettlement),
//   bukan input manual di sini — supaya nilainya konsisten dengan hasil
//   netting Pajak Kini vs Pajak Dimuka PPh 22/23/25.
export const TAX_LIABILITY_TYPES = ['PPH_21', 'PPH_23', 'PPH_4A2', 'PBB'] as const;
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
