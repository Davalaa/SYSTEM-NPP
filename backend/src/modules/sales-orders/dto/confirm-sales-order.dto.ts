import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ConfirmSalesOrderDto {
  @ApiProperty({
    example: 'warehouse-uuid-here',
    description: 'ID gudang tempat stok barang dikeluarkan',
  })
  @IsString()
  warehouseId: string;

  @ApiPropertyOptional({
    example: 'Sales order dikonfirmasi dan stok keluar',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
