import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { PurchaseOrdersService } from './purchase-orders.service';
import { ReceivePurchaseOrderDto } from './dto/receive-purchase-order.dto';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Res } from '@nestjs/common';
import type { Response } from 'express';
import { PdfService } from '../pdf/pdf.service';
import { buildPurchaseOrderPdf } from '../pdf/templates/po-template';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import { buildReportPdf, type ReportColumn } from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';

function formatRupiah(value: number): string {
  return (
    'Rp ' +
    Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })
  );
}

@ApiTags('Purchase Orders')
@ApiBearerAuth()
@Controller('purchase-orders')
@RequireModule('purchase-orders')
export class PurchaseOrdersController {
  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.purchaseOrdersService.findAll();
  }

  private async buildRows() {
    const orders = await this.purchaseOrdersService.findAll();
    return orders.map((po) => ({
      purchaseOrderNo: po.purchaseOrderNo,
      vendorName: po.vendor.name,
      date: new Date(po.orderDate).toLocaleDateString('id-ID'),
      status: po.status,
      grandTotal: formatRupiah(Number(po.grandTotal)),
    }));
  }

  @Get('export/pdf')
  async downloadListPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'No. PO', key: 'purchaseOrderNo', width: 90 },
      { header: 'Vendor', key: 'vendorName', width: '*' },
      { header: 'Tanggal', key: 'date', width: 70 },
      { header: 'Status', key: 'status', width: 70 },
      { header: 'Grand Total', key: 'grandTotal', align: 'right', width: 90 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR PURCHASE ORDER',
      docSubtitle: `Total: ${rows.length} purchase order`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-purchase-order.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadListExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'No. PO', key: 'purchaseOrderNo' },
      { header: 'Vendor', key: 'vendorName' },
      { header: 'Tanggal', key: 'date' },
      { header: 'Status', key: 'status' },
      { header: 'Grand Total', key: 'grandTotal' },
    ];

    const buffer = buildExcelBuffer('Purchase Order', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-purchase-order.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.purchaseOrdersService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePurchaseOrderDto, @CurrentUser() user: AuthUser) {
    return this.purchaseOrdersService.create(dto, user.id);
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
    const company = await this.companySettings.get();
    const docDefinition = buildPurchaseOrderPdf(po as any, company);
    const pdfBuffer = await this.pdfService.generate(docDefinition);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${po.purchaseOrderNo}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
