import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';
import { FixedAssetSource } from '@prisma/client';

export class CreateFixedAssetDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  /** Kode akun Aktiva Tetap 8-digit (18101000-18105000) */
  @IsString()
  @IsNotEmpty()
  @Length(8, 8, { message: 'accountCode harus tepat 8 digit' })
  accountCode: string;

  @IsNotEmpty()
  @IsString()
  accountName: string;

  @IsEnum(FixedAssetSource)
  source: FixedAssetSource;

  @IsDateString()
  acquisitionDate: string;

  @IsNumber()
  @Min(1)
  acquisitionCost: number;

  /** Cuma dipakai kalau source = OPENING_BALANCE */
  @IsOptional()
  @IsNumber()
  @Min(0)
  initialAccumulatedDepreciation?: number;

  /** Cuma dipakai kalau source = NEW_PURCHASE (fallback Bank BNI) */
  @IsOptional()
  @IsString()
  cashBankAccountId?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
