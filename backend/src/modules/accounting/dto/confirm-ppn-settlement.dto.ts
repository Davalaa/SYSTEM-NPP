import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class ConfirmPpnSettlementDto {
  @ApiProperty({ example: 7, description: 'Bulan (1-12)' })
  @IsInt()
  @Min(1)
  @Max(12)
  month: number;

  @ApiProperty({ example: 2026, description: 'Tahun' })
  @IsInt()
  @Min(2000)
  year: number;

  @ApiPropertyOptional({
    description: 'ID rekening bank (COA) untuk setor kurang bayar — wajib kalau hasilnya kurang bayar',
  })
  @IsOptional()
  @IsString()
  bankAccountId?: string;

  @ApiPropertyOptional({ description: 'Nomor Bukti Setor Pajak (SSP)' })
  @IsOptional()
  @IsString()
  buktiSetorNo?: string;

  @ApiPropertyOptional({ description: 'Catatan tambahan' })
  @IsOptional()
  @IsString()
  note?: string;
}
