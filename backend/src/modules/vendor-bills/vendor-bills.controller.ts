import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateVendorBillFromPurchaseOrderDto } from './dto/create-vendor-bill-from-purchase-order.dto';
import { VendorBillsService } from './vendor-bills.service';

@ApiTags('Vendor Bills')
@ApiBearerAuth()
@Controller('vendor-bills')
export class VendorBillsController {
  constructor(private readonly vendorBillsService: VendorBillsService) {}

  @Get()
  findAll() {
    return this.vendorBillsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vendorBillsService.findOne(id);
  }

  @Post('from-purchase-order/:purchaseOrderId')
  createFromPurchaseOrder(
    @Param('purchaseOrderId') purchaseOrderId: string,
    @Body() dto: CreateVendorBillFromPurchaseOrderDto,
  ) {
    return this.vendorBillsService.createFromPurchaseOrder(
      purchaseOrderId,
      dto,
    );
  }

  @Post(':id/mark-paid')
  markPaid(@Param('id') id: string) {
    return this.vendorBillsService.markPaid(id);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.vendorBillsService.cancel(id);
  }
}