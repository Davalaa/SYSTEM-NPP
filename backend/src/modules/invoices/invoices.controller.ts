import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateInvoiceFromSalesOrderDto } from './dto/create-invoice-from-sales-order.dto';
import { InvoicesService } from './invoices.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Res, Patch } from '@nestjs/common';
import type { Response } from 'express';
import { PdfService } from '../pdf/pdf.service';
import { buildInvoicePdf } from '../pdf/templates/invoice-template';
import { CloseWithAdjustmentDto } from './dto/close-with-adjustment.dto';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import { RequireModule } from '../auth/decorators/require-module.decorator';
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

@ApiTags('Invoices')
@ApiBearerAuth()
@Controller('invoices')
@RequireModule('invoices')
export class InvoicesController {
  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.invoicesService.findAll();
  }

  private async buildRows() {
    const invoices = await this.invoicesService.findAll();
    return invoices.map((inv) => ({
      invoiceNo: inv.invoiceNo,
      customerName: inv.customer.name,
      date: new Date(inv.invoiceDate).toLocaleDateString('id-ID'),
      dueDate: inv.dueDate
        ? new Date(inv.dueDate).toLocaleDateString('id-ID')
        : '-',
      status: inv.status,
      grandTotal: formatRupiah(Number(inv.grandTotal)),
    }));
  }

  @Get('export/pdf')
  async downloadListPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'No. Invoice', key: 'invoiceNo', width: 90 },
      { header: 'Customer', key: 'customerName', width: '*' },
      { header: 'Tanggal', key: 'date', width: 70 },
      { header: 'Jatuh Tempo', key: 'dueDate', width: 70 },
      { header: 'Status', key: 'status', width: 70 },
      { header: 'Grand Total', key: 'grandTotal', align: 'right', width: 90 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR INVOICE',
      docSubtitle: `Total: ${rows.length} invoice`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-invoice.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadListExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'No. Invoice', key: 'invoiceNo' },
      { header: 'Customer', key: 'customerName' },
      { header: 'Tanggal', key: 'date' },
      { header: 'Jatuh Tempo', key: 'dueDate' },
      { header: 'Status', key: 'status' },
      { header: 'Grand Total', key: 'grandTotal' },
    ];

    const buffer = buildExcelBuffer('Invoice', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-invoice.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.invoicesService.findOne(id);
  }

  @Post('from-sales-order/:salesOrderId')
  createFromSalesOrder(
    @Param('salesOrderId') salesOrderId: string,
    @Body() dto: CreateInvoiceFromSalesOrderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invoicesService.createFromSalesOrder(
      salesOrderId,
      dto,
      user.id,
    );
  }

  @Post(':id/mark-paid')
  markPaid(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.invoicesService.markPaid(id, user.id);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.invoicesService.cancel(id, user);
  }

  @Patch(':id/close-with-adjustment')
  @RequireModule('closeWithAdjustment')
  closeWithAdjustment(
    @Param('id') id: string,
    @Body() dto: CloseWithAdjustmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invoicesService.closeWithAdjustment(id, dto, user.id);
  }

  @Get(':id/pdf')
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const invoice = await this.invoicesService.findOne(id);
    const company = await this.companySettings.get();
    const docDefinition = buildInvoicePdf(invoice as any, company);
    const pdfBuffer = await this.pdfService.generate(docDefinition);

    const cleanNo = invoice.invoiceNo.replace(/[\/\\]/g, '_');
    const cleanCustomer = (invoice.customer?.name || 'Customer')
      .replace(/[\\/:*?"<>|]/g, '')
      .trim();
    const filename = `INV${cleanNo}_${cleanCustomer}.pdf`;

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
