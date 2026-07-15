import { IsDateString, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateSettlementDto {
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  amount?: number;

  @IsOptional()
  @IsDateString()
  settlementDate?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
