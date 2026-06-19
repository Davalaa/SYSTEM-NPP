import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfirmSalesOrderDto } from './dto/confirm-sales-order.dto';
<<<<<<< HEAD
=======
import { CancelSalesOrderDto } from './dto/cancel-sales-order.dto';
>>>>>>> e6d33d8 (add new files and folders)
import { SalesOrdersService } from './sales-orders.service';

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
  convertFromQuotation(@Param('quotationId') quotationId: string) {
    return this.salesOrdersService.convertFromQuotation(quotationId);
  }

  @Post(':id/confirm')
  confirm(@Param('id') id: string, @Body() body: ConfirmSalesOrderDto) {
    return this.salesOrdersService.confirm(id, body.warehouseId, body.note);
<<<<<<< HEAD
}

  @Post(':id/cancel')
  cancel(@Param('id') id: string, @Body() body: ConfirmSalesOrderDto) {
=======
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string, @Body() body: CancelSalesOrderDto) {
>>>>>>> e6d33d8 (add new files and folders)
    return this.salesOrdersService.cancel(id, body.note);
  }
}