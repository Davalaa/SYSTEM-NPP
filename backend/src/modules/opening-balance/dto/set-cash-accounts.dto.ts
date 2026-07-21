import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsDateString, IsNumber, IsString, Min, ValidateNested } from 'class-validator';

class CashAccountEntryDto {
  @IsString()
  code: string;

  @IsNumber()
  @Min(0)
  amount: number;
}

export class SetCashAccountsDto {
  @IsDateString()
  asOfDate: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CashAccountEntryDto)
  accounts: CashAccountEntryDto[];
}
