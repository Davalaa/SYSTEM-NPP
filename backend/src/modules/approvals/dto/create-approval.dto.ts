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

  @ApiPropertyOptional({
    example: 'user-uuid-here',
    description: 'ID user yang mengajukan approval',
  })
  @IsOptional()
  @IsString()
  requestedById?: string;

  @ApiPropertyOptional({
    example: 'Approval percobaan untuk quotation',
    description: 'Catatan approval',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
