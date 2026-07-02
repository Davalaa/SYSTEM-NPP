import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ReceivePurchaseOrderDto {
  @ApiProperty({
    example: 'isi-warehouse-id-di-sini',
    description: 'ID gudang tujuan barang diterima',
  })
  @IsString()
  warehouseId: string;

  @ApiPropertyOptional({
    example: 'Barang diterima dari purchase order',
    description: 'Catatan penerimaan barang',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
