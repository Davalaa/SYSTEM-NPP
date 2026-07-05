import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateVendorBillDto } from './dto/create-vendor-bill.dto';
import { CreateVendorBillFromPurchaseOrderDto } from './dto/create-vendor-bill-from-purchase-order.dto';
import { VendorBillsService } from './vendor-bills.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { Response } from 'express';
import { PdfService } from '../pdf/pdf.service';
import { buildVendorBillPdf } from '../pdf/templates/vendor-bill-template';

@ApiTags('Vendor Bills')
@ApiBearerAuth()
@Controller('vendor-bills')
export class VendorBillsController {
  constructor(
    private readonly vendorBillsService: VendorBillsService,
    private readonly pdfService: PdfService,
  ) {}

  @Get()
  findAll() {
    return this.vendorBillsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vendorBillsService.findOne(id);
  }

  // Input faktur vendor langsung = penerimaan barang (stok masuk per batch)
  @Post()
  create(@Body() dto: CreateVendorBillDto, @CurrentUser() user: AuthUser) {
    return this.vendorBillsService.create(dto, user.id);
  }

  @Post('from-purchase-order/:purchaseOrderId')
  createFromPurchaseOrder(
    @Param('purchaseOrderId') purchaseOrderId: string,
    @Body() dto: CreateVendorBillFromPurchaseOrderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.vendorBillsService.createFromPurchaseOrder(
      purchaseOrderId,
      dto,
      user.id,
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

  @Get(':id/pdf')
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const vendorBill = await this.vendorBillsService.findOne(id);
    const docDefinition = buildVendorBillPdf(vendorBill as any);
    const pdfBuffer = await this.pdfService.generate(docDefinition);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${vendorBill.vendorBillNo}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
