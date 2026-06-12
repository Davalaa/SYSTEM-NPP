import { ApiPropertyOptional } from '@nestjs/swagger';

export class ApprovalActionDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'ID user yang melakukan approve/reject',
  })
  approverId?: number;

  @ApiPropertyOptional({
    example: 'Disetujui',
    description: 'Catatan approve/reject',
  })
  note?: string;
}