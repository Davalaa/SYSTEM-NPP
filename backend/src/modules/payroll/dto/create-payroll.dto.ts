import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreatePayrollDto {
  @IsNotEmpty()
  @IsString()
  employeeName: string;

  @IsOptional()
  @IsString()
  position?: string;

  @IsNumber()
  @Min(1)
  amount: number;

  @IsDateString()
  payDate: string;

  @IsNotEmpty()
  @IsString()
  period: string; // Contoh: "Juli 2025"

  @IsOptional()
  @IsString()
  note?: string;
}
