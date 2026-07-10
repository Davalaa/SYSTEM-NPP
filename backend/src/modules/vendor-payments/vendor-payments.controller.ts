import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateVendorPaymentFromVendorBillDto } from './dto/create-vendor-payment-from-vendor-bill.dto';
import { VendorPaymentsService } from './vendor-payments.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { PdfService } from '../pdf/pdf.service';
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

@ApiTags('Vendor Payments')
@ApiBearerAuth()
@Controller('vendor-payments')
@RequireModule('vendor-payments')
export class VendorPaymentsController {
  constructor(
    private readonly vendorPaymentsService: VendorPaymentsService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.vendorPaymentsService.findAll();
  }

  private async buildRows() {
    const payments = await this.vendorPaymentsService.findAll();
    return payments.map((p) => ({
      vendorPaymentNo: p.vendorPaymentNo,
      vendorBillNo: p.vendorBill.vendorBillNo,
      vendorName: p.vendor.name,
      date: new Date(p.paymentDate).toLocaleDateString('id-ID'),
      amount: formatRupiah(Number(p.amount)),
      method: p.method,
    }));
  }

  @Get('export/pdf')
  async downloadPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'No. Pembayaran', key: 'vendorPaymentNo', width: 90 },
      { header: 'No. Faktur', key: 'vendorBillNo', width: 90 },
      { header: 'Vendor', key: 'vendorName', width: '*' },
      { header: 'Tanggal', key: 'date', width: 70 },
      { header: 'Jumlah', key: 'amount', align: 'right', width: 90 },
      { header: 'Metode', key: 'method', width: 80 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR PEMBAYARAN VENDOR',
      docSubtitle: `Total: ${rows.length} pembayaran`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-pembayaran-vendor.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'No. Pembayaran', key: 'vendorPaymentNo' },
      { header: 'No. Faktur', key: 'vendorBillNo' },
      { header: 'Vendor', key: 'vendorName' },
      { header: 'Tanggal', key: 'date' },
      { header: 'Jumlah', key: 'amount' },
      { header: 'Metode', key: 'method' },
    ];

    const buffer = buildExcelBuffer('Pembayaran Vendor', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-pembayaran-vendor.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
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
