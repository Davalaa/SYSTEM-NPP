import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateApprovalDto {
  @ApiProperty({
    example: 'QUOTATION',
    description: 'Nama modul yang membutuhkan approval',
  })
  module: string;

  @ApiProperty({
    example: 1,
    description: 'ID data/transaksi yang diajukan approval',
  })
  referenceId: number;

  @ApiPropertyOptional({
    example: 1,
    description: 'ID user yang mengajukan approval',
  })
  requestedById?: number;

  @ApiPropertyOptional({
    example: 'Approval percobaan untuk quotation',
    description: 'Catatan approval',
  })
  note?: string;
}