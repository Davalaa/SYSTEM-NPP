import { IsEnum, IsNotEmpty } from 'class-validator';
import { UserStatus } from '@prisma/client';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateUserStatusDto {
  @ApiProperty({ enum: UserStatus, example: 'ACTIVE' })
  @IsEnum(UserStatus, { message: 'Status harus ACTIVE atau INACTIVE' })
  @IsNotEmpty({ message: 'Status wajib diisi' })
  status: UserStatus;
}
