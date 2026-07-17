import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CloseWithAdjustmentDto {
  @ApiProperty({
    example: 'Penyesuaian selisih kurang bayar karena biaya admin transfer',
    description: 'Catatan alasan penutupan invoice dengan penyesuaian',
  })
  @IsString()
  @IsNotEmpty()
  adjustmentNote: string;
}
