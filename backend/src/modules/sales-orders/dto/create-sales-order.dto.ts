import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class SalesOrderItemDto {
  @IsString()
  productId: string;

  @IsNumber()
  @Min(1)
  quantity: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number; // persen

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number; // persen PPN per item

  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @IsOptional()
  @IsString()
  batchNumber?: string;
}

// Sales order manual dari form order rumah sakit (customer).
// Isi bisa berbeda dari SPH karena RS menyesuaikan ketentuan mereka.
export class CreateSalesOrderDto {
  @IsString()
  customerId: string;

  @IsOptional()
  @IsString()
  salesId?: string;

  @IsOptional()
  @IsEnum(['REGULER', 'INAPROC'])
  channel?: 'REGULER' | 'INAPROC';

  @IsOptional()
  @IsString()
  quotationId?: string; // referensi SPH (opsional)

  @IsOptional()
  @IsString()
  warehouseId?: string; // gudang asal stok (opsional saat draft, dipakai untuk pilih batch/ED dari stok riil)

  @IsOptional()
  @IsDateString()
  orderDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number; // diskon global nominal

  @IsOptional()
  @IsNumber()
  @Min(0)
  tax?: number; // PPN global dalam persentase (%)

  @IsOptional()
  @IsString()
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SalesOrderItemDto)
  items: SalesOrderItemDto[];
}