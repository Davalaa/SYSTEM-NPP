import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export const TAX_LIABILITY_TYPES = ['PPH_21', 'PPH_23', 'PPH_4A2', 'PPH_25', 'PPH_29', 'PBB'] as const;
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
