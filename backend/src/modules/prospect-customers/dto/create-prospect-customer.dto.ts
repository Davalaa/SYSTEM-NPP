import { IsString, IsOptional, IsIn } from 'class-validator';

export class CreateProspectCustomerDto {
  @IsString()
  name: string;

  @IsString()
  @IsIn(['RS', 'DINKES', 'APOTEK', 'KLINIK', 'PUSKESMAS', 'LAINNYA'])
  type: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  picName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  @IsIn(['BELUM_DIHUBUNGI', 'SUDAH_DIHUBUNGI', 'DEAL', 'TIDAK_TERTARIK'])
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
