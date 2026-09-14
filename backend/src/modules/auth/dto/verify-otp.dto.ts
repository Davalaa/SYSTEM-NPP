import { IsEmail, IsNotEmpty, Length, Matches } from 'class-validator';

export class VerifyOtpDto {
  @IsEmail({}, { message: 'Format email tidak valid' })
  @IsNotEmpty({ message: 'Email wajib diisi' })
  email: string;

  @Length(6, 6, { message: 'Kode OTP harus 6 digit' })
  @Matches(/^\d{6}$/, { message: 'Kode OTP harus berupa 6 digit angka' })
  otp: string;
}
