import { IsNotEmpty, IsString, Matches, MinLength } from 'class-validator';
import {
  STRONG_PASSWORD_MESSAGE,
  STRONG_PASSWORD_REGEX,
} from '../../users/dto/create-user.dto';

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Sesi reset password tidak valid' })
  resetToken: string;

  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  @Matches(STRONG_PASSWORD_REGEX, { message: STRONG_PASSWORD_MESSAGE })
  @IsNotEmpty({ message: 'Password baru wajib diisi' })
  newPassword: string;
}
