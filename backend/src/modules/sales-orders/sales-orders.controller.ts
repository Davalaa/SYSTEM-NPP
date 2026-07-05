import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfirmSalesOrderDto } from './dto/confirm-sales-order.dto';
import { CreateSalesOrderDto } from './dto/create-sales-order.dto';
import { UpdateSalesOrderDto } from './dto/update-sales-order.dto';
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

  // SO manual dari form order rumah sakit (boleh beda dari SPH)
  @Post()
  create(@Body() dto: CreateSalesOrderDto, @CurrentUser() user: AuthUser) {
    return this.salesOrdersService.create(dto, user.id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSalesOrderDto) {
    return this.salesOrdersService.update(id, dto);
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
