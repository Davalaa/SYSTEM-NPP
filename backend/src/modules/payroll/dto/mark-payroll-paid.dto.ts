import { IsOptional, IsString } from 'class-validator';

export class MarkPayrollPaidDto {
  /** ChartOfAccount.id akun kas/bank yang benar-benar keluar (opsional, fallback Bank BNI) */
  @IsOptional()
  @IsString()
  cashBankAccountId?: string;
}
