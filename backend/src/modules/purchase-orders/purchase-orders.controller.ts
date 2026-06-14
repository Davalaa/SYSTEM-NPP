import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreatePurchaseOrderFromPrDto } from './dto/create-purchase-order-from-pr.dto';
import { PurchaseOrdersService } from './purchase-orders.service';
import { ReceivePurchaseOrderDto } from './dto/receive-purchase-order.dto';

@ApiTags('Purchase Orders')
@ApiBearerAuth()
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(private readonly purchaseOrdersService: PurchaseOrdersService) {}

  @Get()
  findAll() {
    return this.purchaseOrdersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.purchaseOrdersService.findOne(id);
  }

  @Post('from-purchase-request/:purchaseRequestId')
  createFromPurchaseRequest(
    @Param('purchaseRequestId') purchaseRequestId: string,
    @Body() dto: CreatePurchaseOrderFromPrDto,
  ) {
    return this.purchaseOrdersService.createFromPurchaseRequest(
      purchaseRequestId,
      dto,
    );
  }

  @Post(':id/order')
  markAsOrdered(@Param('id') id: string) {
    return this.purchaseOrdersService.markAsOrdered(id);
  }

    @Post(':id/receive')
  receive(
    @Param('id') id: string,
    @Body() dto: ReceivePurchaseOrderDto,
  ) {
    return this.purchaseOrdersService.receive(id, dto);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.purchaseOrdersService.cancel(id);
  }
}