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
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';

function formatRupiah(value: number): string {
  return (
    'Rp ' +
    Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })
  );
}

@ApiTags('Vendor Bills')
@ApiBearerAuth()
@Controller('vendor-bills')
@RequireModule('vendor-bills')
export class VendorBillsController {
  constructor(
    private readonly vendorBillsService: VendorBillsService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.vendorBillsService.findAll();
  }

  private async buildRows() {
    const bills = await this.vendorBillsService.findAll();
    return bills.map((b) => ({
      vendorBillNo: b.vendorBillNo,
      vendorInvoiceNo: b.vendorInvoiceNo ?? '-',
      vendorName: b.vendor.name,
      date: new Date(b.billDate).toLocaleDateString('id-ID'),
      status: b.status,
      grandTotal: formatRupiah(Number(b.grandTotal)),
    }));
  }

  @Get('export/pdf')
  async downloadListPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'No. Faktur', key: 'vendorBillNo', width: 90 },
      { header: 'No. Faktur Vendor', key: 'vendorInvoiceNo', width: 90 },
      { header: 'Vendor', key: 'vendorName', width: '*' },
      { header: 'Tanggal', key: 'date', width: 70 },
      { header: 'Status', key: 'status', width: 70 },
      { header: 'Grand Total', key: 'grandTotal', align: 'right', width: 90 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR VENDOR BILLS',
      docSubtitle: `Total: ${rows.length} faktur`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-vendor-bills.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadListExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'No. Faktur', key: 'vendorBillNo' },
      { header: 'No. Faktur Vendor', key: 'vendorInvoiceNo' },
      { header: 'Vendor', key: 'vendorName' },
      { header: 'Tanggal', key: 'date' },
      { header: 'Status', key: 'status' },
      { header: 'Grand Total', key: 'grandTotal' },
    ];

    const buffer = buildExcelBuffer('Vendor Bills', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-vendor-bills.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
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
  markPaid(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.vendorBillsService.markPaid(id, user.id);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.vendorBillsService.cancel(id, user);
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
