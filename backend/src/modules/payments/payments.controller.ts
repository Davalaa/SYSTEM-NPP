import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreatePaymentFromInvoiceDto } from './dto/create-payment-from-invoice.dto';
import { PaymentsService } from './payments.service';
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

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
@RequireModule('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.paymentsService.findAll();
  }

  private async buildRows() {
    const payments = await this.paymentsService.findAll();
    return payments.map((p) => ({
      paymentNo: p.paymentNo,
      invoiceNo: p.invoice.invoiceNo,
      customerName: p.customer.name,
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
      { header: 'No. Pembayaran', key: 'paymentNo', width: 90 },
      { header: 'No. Invoice', key: 'invoiceNo', width: 90 },
      { header: 'Customer', key: 'customerName', width: '*' },
      { header: 'Tanggal', key: 'date', width: 70 },
      { header: 'Jumlah', key: 'amount', align: 'right', width: 90 },
      { header: 'Metode', key: 'method', width: 80 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR PEMBAYARAN',
      docSubtitle: `Total: ${rows.length} pembayaran`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-pembayaran.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'No. Pembayaran', key: 'paymentNo' },
      { header: 'No. Invoice', key: 'invoiceNo' },
      { header: 'Customer', key: 'customerName' },
      { header: 'Tanggal', key: 'date' },
      { header: 'Jumlah', key: 'amount' },
      { header: 'Metode', key: 'method' },
    ];

    const buffer = buildExcelBuffer('Pembayaran', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-pembayaran.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.paymentsService.findOne(id);
  }

  @Post('from-invoice/:invoiceId')
  createFromInvoice(
    @Param('invoiceId') invoiceId: string,
    @Body() dto: CreatePaymentFromInvoiceDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.paymentsService.createFromInvoice(invoiceId, dto, user.id);
  }
}
