import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

// `approverId` SENGAJA tidak ada di sini lagi — dulu diambil dari body
// (bisa dipalsukan jadi user manapun). Sekarang selalu diambil dari
// @CurrentUser() di controller, gak bisa diklaim lewat request.
export class ApprovalActionDto {
  @ApiPropertyOptional({
    example: 'Disetujui',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
