import { IsDateString, IsOptional, IsString } from 'class-validator';

export class UpdateOpeningBalanceDto {
  @IsOptional()
  @IsDateString()
  asOfDate?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
