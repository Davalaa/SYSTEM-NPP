import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';
import { UserStatus } from '@prisma/client';

// Wajib ada huruf kecil, huruf besar, angka, DAN karakter spesial — supaya
// password gak gampang ditebak/di-brute-force (password kayak "password123"
// lolos MinLength(8) tapi tetap lemah tanpa aturan ini).
export const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;
export const STRONG_PASSWORD_MESSAGE =
  'Password harus mengandung huruf besar, huruf kecil, angka, dan karakter spesial (mis. !@#$%)';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama wajib diisi' })
  name: string;

  @IsEmail({}, { message: 'Format email tidak valid' })
  @IsNotEmpty({ message: 'Email wajib diisi' })
  email: string;

  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  @Matches(STRONG_PASSWORD_REGEX, { message: STRONG_PASSWORD_MESSAGE })
  @IsNotEmpty({ message: 'Password wajib diisi' })
  password: string;

  @IsUUID('4', { message: 'Role tidak valid' })
  @IsNotEmpty({ message: 'Role wajib diisi' })
  roleId: string;

  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
