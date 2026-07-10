import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';

@ApiBearerAuth()
@Controller('customers')
@RequireModule('customers')
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.customersService.findAll();
  }

  private async buildRows() {
    const customers = await this.customersService.findAll();
    return customers.map((c) => ({
      code: c.code,
      name: c.name,
      phone: c.phone ?? '-',
      email: c.email ?? '-',
      city: c.city ?? '-',
      address: c.address ?? '-',
      npwp: c.npwp ?? '-',
    }));
  }

  @Get('export/pdf')
  async downloadPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Kode', key: 'code', width: 55 },
      { header: 'Nama', key: 'name', width: '*' },
      { header: 'Telepon', key: 'phone', width: 80 },
      { header: 'Email', key: 'email', width: 110 },
      { header: 'Kota', key: 'city', width: 70 },
      { header: 'NPWP', key: 'npwp', width: 90 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR CUSTOMER',
      docSubtitle: `Total: ${rows.length} customer`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-customer.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'Kode', key: 'code' },
      { header: 'Nama', key: 'name' },
      { header: 'Telepon', key: 'phone' },
      { header: 'Email', key: 'email' },
      { header: 'Kota', key: 'city' },
      { header: 'Alamat', key: 'address' },
      { header: 'NPWP', key: 'npwp' },
    ];

    const buffer = buildExcelBuffer('Customer', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-customer.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.customersService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateCustomerDto) {
    return this.customersService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    return this.customersService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.customersService.remove(id);
  }
}
