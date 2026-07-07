import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { CreatePurchaseOrderFromPrDto } from './dto/create-purchase-order-from-pr.dto';
import { PurchaseOrdersService } from './purchase-orders.service';
import { ReceivePurchaseOrderDto } from './dto/receive-purchase-order.dto';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Res } from '@nestjs/common';
import type { Response } from 'express';
import { PdfService } from '../pdf/pdf.service';
import { buildPurchaseOrderPdf } from '../pdf/templates/po-template';

@ApiTags('Purchase Orders')
@ApiBearerAuth()
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersService,
    private readonly pdfService: PdfService,
  ) {}

  @Get()
  findAll() {
    return this.purchaseOrdersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.purchaseOrdersService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePurchaseOrderDto, @CurrentUser() user: AuthUser) {
    return this.purchaseOrdersService.create(dto, user.id);
  }

  @Post('from-purchase-request/:purchaseRequestId')
  createFromPurchaseRequest(
    @Param('purchaseRequestId') purchaseRequestId: string,
    @Body() dto: CreatePurchaseOrderFromPrDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.purchaseOrdersService.createFromPurchaseRequest(
      purchaseRequestId,
      dto,
      user.id,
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
    @CurrentUser() user: AuthUser,
  ) {
    return this.purchaseOrdersService.receive(id, dto, user.id);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.purchaseOrdersService.cancel(id);
  }

  @Get(':id/pdf')
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const po = await this.purchaseOrdersService.findOne(id);
    const docDefinition = buildPurchaseOrderPdf(po as any);
    const pdfBuffer = await this.pdfService.generate(docDefinition);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${po.purchaseOrderNo}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
