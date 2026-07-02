import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CancelSalesOrderDto {
  @ApiPropertyOptional({
    example: 'Customer membatalkan pesanan',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
