import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class VendorBillItemDto {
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

// Input faktur/invoice dari vendor saat barang sampai di gudang.
// Sekaligus form penerimaan barang: stok masuk berdasarkan item di sini,
// karena vendor bisa mengirim sebagian saja dari purchase request.
export class CreateVendorBillDto {
  @IsString()
  vendorId: string;

  @IsString()
  warehouseId: string;

  @IsOptional()
  @IsString()
  purchaseRequestId?: string;

  @IsOptional()
  @IsString()
  vendorInvoiceNo?: string;

  @IsOptional()
  @IsDateString()
  billDate?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number; // diskon global nominal

  @IsOptional()
  @IsString()
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => VendorBillItemDto)
  items: VendorBillItemDto[];
}
