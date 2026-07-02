import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfirmSalesOrderDto } from './dto/confirm-sales-order.dto';
import { SalesOrdersService } from './sales-orders.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Sales Orders')
@ApiBearerAuth()
@Controller('sales-orders')
export class SalesOrdersController {
  constructor(private readonly salesOrdersService: SalesOrdersService) {}

  @Get()
  findAll() {
    return this.salesOrdersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.salesOrdersService.findOne(id);
  }

  @Post('from-quotation/:quotationId')
  convertFromQuotation(
    @Param('quotationId') quotationId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.salesOrdersService.convertFromQuotation(quotationId, user.id);
  }

  @Post(':id/confirm')
  confirm(
    @Param('id') id: string,
    @Body() body: ConfirmSalesOrderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.salesOrdersService.confirm(
      id,
      body.warehouseId,
      user.id,
      body.note,
    );
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string, @Body() body: ConfirmSalesOrderDto) {
    return this.salesOrdersService.cancel(id, body.note);
  }
}
