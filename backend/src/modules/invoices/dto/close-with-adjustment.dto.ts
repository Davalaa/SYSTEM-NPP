import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CloseWithAdjustmentDto {
  @ApiProperty({
    example: 'Penyesuaian selisih kurang bayar karena biaya admin transfer',
    description: 'Catatan alasan penutupan invoice dengan penyesuaian',
  })
  @IsString()
  @IsNotEmpty()
  adjustmentNote: string;

  // ─── Penutupan proyek pemerintah (PPN dipungut + PPh dipotong) ──────
  // Semua field di bawah opsional — kalau salah satu diisi, ketiganya
  // (pphArticle, ppnWithheldAmount, pphWithheldAmount) wajib diisi dan
  // totalnya harus pas sama dengan sisa tagihan (outstanding).
  @ApiPropertyOptional({
    enum: ['PPH22', 'PPH23', 'PPH4A2'],
    description:
      'Pasal PPh yang dipotong bendahara pemerintah. PPh 22/23 tidak final (jadi kredit pajak/aset), PPh 4(2) final (jadi beban).',
  })
  @IsOptional()
  @IsIn(['PPH22', 'PPH23', 'PPH4A2'])
  pphArticle?: 'PPH22' | 'PPH23' | 'PPH4A2';

  @ApiPropertyOptional({
    description: 'Jumlah PPN yang dipungut & disetor langsung oleh bendahara pemerintah',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  ppnWithheldAmount?: number;

  @ApiPropertyOptional({
    description: 'Jumlah PPh yang dipotong bendahara pemerintah',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  pphWithheldAmount?: number;

  @ApiPropertyOptional({ description: 'Nomor Bukti Pungut PPN' })
  @IsOptional()
  @IsString()
  buktiPungutNo?: string;

  @ApiPropertyOptional({ description: 'Nomor Bukti Potong PPh' })
  @IsOptional()
  @IsString()
  buktiPotongNo?: string;
}
