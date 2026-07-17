import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateManualIncomeDto {
  @IsDateString()
  date: string;

  @IsNotEmpty()
  @IsString()
  description: string;

  /** Kode akun 8-digit dari Chart of Account (mis. "70100000") */
  @IsString()
  @IsNotEmpty()
  @Length(8, 8, { message: 'accountCode harus tepat 8 digit' })
  accountCode: string;

  /** Nama akun sesuai COA (mis. "Jasa Giro") */
  @IsString()
  @IsNotEmpty()
  accountName: string;

  @IsNumber()
  @Min(1)
  amount: number;

  @IsOptional()
  @IsString()
  note?: string;
}
