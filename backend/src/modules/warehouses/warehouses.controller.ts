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
import { WarehousesService } from './warehouses.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';

@ApiBearerAuth()
@Controller('warehouses')
@RequireModule('warehouses')
export class WarehousesController {
  constructor(
    private readonly warehousesService: WarehousesService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.warehousesService.findAll();
  }

  private async buildRows() {
    const warehouses = await this.warehousesService.findAll();
    return warehouses.map((w) => ({
      code: w.code,
      name: w.name,
      address: w.address ?? '-',
    }));
  }

  @Get('export/pdf')
  async downloadPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Kode', key: 'code', width: 70 },
      { header: 'Nama Gudang', key: 'name', width: '*' },
      { header: 'Alamat', key: 'address', width: 220 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR GUDANG',
      docSubtitle: `Total: ${rows.length} gudang`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-gudang.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'Kode', key: 'code' },
      { header: 'Nama Gudang', key: 'name' },
      { header: 'Alamat', key: 'address' },
    ];

    const buffer = buildExcelBuffer('Gudang', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-gudang.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.warehousesService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateWarehouseDto) {
    return this.warehousesService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateWarehouseDto) {
    return this.warehousesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.warehousesService.remove(id);
  }
}
