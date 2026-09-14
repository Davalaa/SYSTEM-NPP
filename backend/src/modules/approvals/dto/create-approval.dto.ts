import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CreateApprovalDto {
  @ApiProperty({
    example: 'QUOTATION',
    description: 'Nama modul yang membutuhkan approval',
  })
  @IsString()
  module: string;

  @ApiProperty({
    example: 'quotation-uuid-here',
    description: 'ID data/transaksi yang diajukan approval',
  })
  @IsString()
  referenceId: string;

  // `requestedById` SENGAJA tidak ada di sini — dulu diambil dari body
  // (bisa dipalsukan jadi user manapun). Sekarang selalu diambil dari
  // @CurrentUser() di controller.

  @ApiPropertyOptional({
    example: 'Approval percobaan untuk quotation',
    description: 'Catatan approval',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
