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

export class VendorBillFromPOItemDto {
  @IsString()
  purchaseOrderItemId: string;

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

  // ED & batch wajib — vendor bill dari PO ini adalah dokumen penerimaan resmi.
  @IsDateString()
  expiryDate: string;

  @IsString()
  batchNumber: string;
}

export class CreateVendorBillFromPurchaseOrderDto {
  @IsString()
  warehouseId: string;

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
  @IsString()
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => VendorBillFromPOItemDto)
  items: VendorBillFromPOItemDto[];
}
