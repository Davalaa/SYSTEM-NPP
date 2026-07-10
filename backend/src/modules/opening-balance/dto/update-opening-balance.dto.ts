import { IsDateString, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateOpeningBalanceDto {
  @IsOptional()
  @IsDateString()
  asOfDate?: string;

  @IsOptional()
  @IsNumber()
  cashAndBank?: number;

  @IsOptional()
  @IsNumber()
  receivables?: number;

  @IsOptional()
  @IsNumber()
  payables?: number;

  @IsOptional()
  @IsString()
  note?: string;
}
