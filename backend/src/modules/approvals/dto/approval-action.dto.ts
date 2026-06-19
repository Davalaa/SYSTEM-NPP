import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ApprovalActionDto {
  @ApiPropertyOptional({
    example: 'user-uuid-here',
<<<<<<< HEAD
    description: 'ID user yang melakukan approve/reject',
=======
>>>>>>> e6d33d8 (add new files and folders)
  })
  @IsOptional()
  @IsString()
  approverId?: string;

  @ApiPropertyOptional({
    example: 'Disetujui',
  })
  @IsOptional()
  @IsString()
  note?: string;
}