import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class StockAdjustmentDto {
  @IsString()
  productId: string;

  @IsString()
  warehouseId: string;

  @IsNumber()
  @Min(0)
  newQuantity: number;

  @IsOptional()
  @IsString()
  referenceNo?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
