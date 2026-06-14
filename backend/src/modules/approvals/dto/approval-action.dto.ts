import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ApprovalActionDto {
  @ApiPropertyOptional({
    example: 'user-uuid-here',
    description: 'ID user yang melakukan approve/reject',
  })
  @IsOptional()
  @IsString()
  approverId?: string;

  @ApiPropertyOptional({
    example: 'Disetujui',
    description: 'Catatan approve/reject',
  })
  @IsOptional()
  @IsString()
  note?: string;
}