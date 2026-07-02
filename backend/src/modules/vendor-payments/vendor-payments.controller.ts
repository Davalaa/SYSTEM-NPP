import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateVendorPaymentFromVendorBillDto } from './dto/create-vendor-payment-from-vendor-bill.dto';
import { VendorPaymentsService } from './vendor-payments.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Vendor Payments')
@ApiBearerAuth()
@Controller('vendor-payments')
export class VendorPaymentsController {
  constructor(private readonly vendorPaymentsService: VendorPaymentsService) {}

  @Get()
  findAll() {
    return this.vendorPaymentsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vendorPaymentsService.findOne(id);
  }

  @Post('from-vendor-bill/:vendorBillId')
  createFromVendorBill(
    @Param('vendorBillId') vendorBillId: string,
    @Body() dto: CreateVendorPaymentFromVendorBillDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.vendorPaymentsService.createFromVendorBill(
      vendorBillId,
      dto,
      user.id,
    );
  }
}
