import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ConfirmAnnualTaxSettlementDto {
  @ApiProperty({ example: 2026, description: 'Tahun pajak' })
  @IsInt()
  @Min(2000)
  year: number;

  @ApiProperty({
    description: 'Pajak Kini — dihitung finance di luar sistem sesuai SPT Tahunan PPh Badan',
  })
  @IsNumber()
  @Min(0.01)
  pajakKini: number;

  @ApiPropertyOptional({ description: 'Catatan tambahan' })
  @IsOptional()
  @IsString()
  note?: string;
}
