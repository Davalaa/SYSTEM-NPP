import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateManualExpenseDto {
  @IsDateString()
  date: string;

  @IsNotEmpty()
  @IsString()
  description: string;

  /** Kode akun 8-digit dari Chart of Account (mis. "62209000") */
  @IsString()
  @IsNotEmpty()
  @Length(8, 8, { message: 'accountCode harus tepat 8 digit' })
  accountCode: string;

  /** Nama akun sesuai COA (mis. "By. Administrasi Lainnya") */
  @IsString()
  @IsNotEmpty()
  accountName: string;

  /** ChartOfAccount.id akun kas/bank yang benar-benar keluar (opsional, fallback Bank BNI) */
  @IsOptional()
  @IsString()
  cashBankAccountId?: string;

  @IsNumber()
  @Min(1)
  amount: number;

  @IsOptional()
  @IsString()
  note?: string;
}
