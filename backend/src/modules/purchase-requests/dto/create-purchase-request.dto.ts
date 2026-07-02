import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreatePurchaseRequestItemDto {
  @ApiProperty({
    example: 'product-uuid-here',
  })
  @IsString()
  productId: string;

  @ApiProperty({
    example: 10,
  })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({
    example: 'Barang dibutuhkan untuk restock',
  })
  @IsOptional()
  @IsString()
  note?: string;
}

export class CreatePurchaseRequestDto {
  @ApiPropertyOptional({
    example: 'user-uuid-here',
  })
  @IsOptional()
  @IsString()
  requestedById?: string;

  @ApiPropertyOptional({
    example: 'Request pembelian untuk stok menipis',
  })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiProperty({
    type: [CreatePurchaseRequestItemDto],
    example: [
      {
        productId: 'product-uuid-here',
        quantity: 10,
        note: 'Restock produk',
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseRequestItemDto)
  items: CreatePurchaseRequestItemDto[];
}
