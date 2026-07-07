import { IsNumber, IsString, Min } from 'class-validator';

export class CreateUnitConversionDto {
  @IsString()
  unitName: string;

  // 1 unitName = conversionFactor x satuan dasar produk (Product.unit)
  @IsNumber()
  @Min(0.0001)
  conversionFactor: number;
}
