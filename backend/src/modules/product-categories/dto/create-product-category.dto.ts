import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';
import { ProductCategoryType } from '@prisma/client';

export class CreateProductCategoryDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(ProductCategoryType)
  type?: ProductCategoryType;
}
