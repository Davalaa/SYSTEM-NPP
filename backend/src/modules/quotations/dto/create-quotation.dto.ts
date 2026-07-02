import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateQuotationItemDto {
  @ApiProperty({
    example: 'product-uuid-here',
  })
  @IsString()
  productId: string;

  @ApiPropertyOptional({
    example: 'Pcs',
  })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiProperty({
    example: 2,
  })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiProperty({
    example: 150000,
  })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({
    example: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiPropertyOptional({
    example: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number;
}

export class CreateQuotationDto {
  @ApiProperty({
    example: 'customer-uuid-here',
  })
  @IsString()
  customerId: string;

  @ApiPropertyOptional({
    example: 'user-uuid-here',
  })
  @IsOptional()
  @IsString()
  salesId?: string;

  @ApiPropertyOptional({
    example: '2026-07-01',
  })
  @IsOptional()
  @IsDateString()
  validUntil?: string;

  @ApiPropertyOptional({
    example: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;

  @ApiPropertyOptional({
    example: 11,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  tax?: number;

  @ApiPropertyOptional({
    example: 'Penawaran untuk customer rumah sakit',
  })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiProperty({
    type: [CreateQuotationItemDto],
    example: [
      {
        productId: 'product-uuid-here',
        quantity: 2,
        price: 150000,
        discount: 0,
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuotationItemDto)
  items: CreateQuotationItemDto[];
}
