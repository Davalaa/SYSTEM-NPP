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
import { VendorsService } from './vendors.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';

@ApiBearerAuth()
@Controller('vendors')
@RequireModule('vendors')
export class VendorsController {
  constructor(
    private readonly vendorsService: VendorsService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.vendorsService.findAll();
  }

  private async buildRows() {
    const vendors = await this.vendorsService.findAll();
    return vendors.map((v) => ({
      code: v.code,
      name: v.name,
      phone: v.phone ?? '-',
      address: v.address ?? '-',
      city: v.city ?? '-',
      province: v.province ?? '-',
    }));
  }

  @Get('export/pdf')
  async downloadPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Kode', key: 'code', width: 55 },
      { header: 'Nama', key: 'name', width: '*' },
      { header: 'Alamat', key: 'address', width: 130 },
      { header: 'Kota', key: 'city', width: 70 },
      { header: 'Provinsi', key: 'province', width: 70 },
      { header: 'Telepon', key: 'phone', width: 80 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR VENDOR',
      docSubtitle: `Total: ${rows.length} vendor`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-vendor.pdf"`,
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
      { header: 'Alamat', key: 'address' },
      { header: 'Kota', key: 'city' },
      { header: 'Provinsi', key: 'province' },
      { header: 'Telepon', key: 'phone' },
    ];

    const buffer = buildExcelBuffer('Vendor', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-vendor.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.vendorsService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateVendorDto) {
    return this.vendorsService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateVendorDto) {
    return this.vendorsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.vendorsService.remove(id);
  }
}
