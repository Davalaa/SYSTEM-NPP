import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ConfirmSalesOrderDto } from './dto/confirm-sales-order.dto';
import { CancelSalesOrderDto } from './dto/cancel-sales-order.dto';
import { CreateSalesOrderDto } from './dto/create-sales-order.dto';
import { UpdateSalesOrderDto } from './dto/update-sales-order.dto';
import { SalesOrdersService } from './sales-orders.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { PdfService } from '../pdf/pdf.service';
import { buildSuratJalanPdf } from '../pdf/templates/surat-jalan-template';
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

@ApiTags('Sales Orders')
@ApiBearerAuth()
@Controller('sales-orders')
@RequireModule('sales-orders')
export class SalesOrdersController {
  constructor(
    private readonly salesOrdersService: SalesOrdersService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.salesOrdersService.findAll();
  }

  private async buildRows() {
    const orders = await this.salesOrdersService.findAll();
    return orders.map((o) => ({
      salesOrderNo: o.salesOrderNo,
      customerName: o.customer.name,
      date: new Date(o.orderDate).toLocaleDateString('id-ID'),
      status: o.status,
      grandTotal: formatRupiah(Number(o.grandTotal)),
    }));
  }

  @Get('export/pdf')
  async downloadListPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'No. SO', key: 'salesOrderNo', width: 90 },
      { header: 'Customer', key: 'customerName', width: '*' },
      { header: 'Tanggal', key: 'date', width: 70 },
      { header: 'Status', key: 'status', width: 80 },
      { header: 'Grand Total', key: 'grandTotal', align: 'right', width: 90 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR SALES ORDER',
      docSubtitle: `Total: ${rows.length} sales order`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-sales-order.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadListExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'No. SO', key: 'salesOrderNo' },
      { header: 'Customer', key: 'customerName' },
      { header: 'Tanggal', key: 'date' },
      { header: 'Status', key: 'status' },
      { header: 'Grand Total', key: 'grandTotal' },
    ];

    const buffer = buildExcelBuffer('Sales Order', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-sales-order.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.salesOrdersService.findOne(id);
  }

  // SO manual dari form order rumah sakit (boleh beda dari SPH)
  @Post()
  create(@Body() dto: CreateSalesOrderDto, @CurrentUser() user: AuthUser) {
    return this.salesOrdersService.create(dto, user.id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSalesOrderDto) {
    return this.salesOrdersService.update(id, dto);
  }

  @Post('from-quotation/:quotationId')
  convertFromQuotation(
    @Param('quotationId') quotationId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.salesOrdersService.convertFromQuotation(quotationId, user.id);
  }

  @Post(':id/confirm')
  confirm(
    @Param('id') id: string,
    @Body() body: ConfirmSalesOrderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.salesOrdersService.confirm(
      id,
      body.warehouseId,
      user.id,
      body.note,
    );
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string, @Body() body: CancelSalesOrderDto) {
    return this.salesOrdersService.cancel(id, body.note);
  }

  @Get(':id/pdf')
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const so = await this.salesOrdersService.findOne(id);

    if (so.status !== 'CONFIRMED') {
      throw new BadRequestException(
        'Surat jalan hanya bisa dicetak untuk Sales Order yang sudah CONFIRMED',
      );
    }

    const company = await this.companySettings.get();
    const docDefinition = buildSuratJalanPdf(so, company);
    const pdfBuffer = await this.pdfService.generate(docDefinition);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="Surat-Jalan-${so.salesOrderNo}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
