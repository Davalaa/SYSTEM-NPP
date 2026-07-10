import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { StockInDto } from './dto/stock-in.dto';
import { StockOutDto } from './dto/stock-out.dto';
import { StockAdjustmentDto } from './dto/stock-adjustment.dto';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';

@ApiBearerAuth()
@Controller('inventory')
@RequireModule('inventory')
export class InventoryController {
  constructor(
    private readonly inventoryService: InventoryService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get('stock-balances')
  getStockBalances() {
    return this.inventoryService.getStockBalances();
  }

  private async buildRows() {
    const balances = await this.inventoryService.getStockBalances();
    return balances.map((b) => ({
      code: b.product.code,
      name: b.product.name,
      category: b.product.category?.name ?? '-',
      warehouse: b.warehouse.name,
      quantity: b.quantity,
      minimumStock: b.product.minimumStock,
    }));
  }

  @Get('export/pdf')
  async downloadListPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Kode', key: 'code', width: 55 },
      { header: 'Nama Produk', key: 'name', width: '*' },
      { header: 'Kategori', key: 'category', width: 90 },
      { header: 'Gudang', key: 'warehouse', width: 90 },
      { header: 'Stok', key: 'quantity', align: 'right', width: 50 },
      { header: 'Min. Stok', key: 'minimumStock', align: 'right', width: 55 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'SALDO STOK',
      docSubtitle: `Total: ${rows.length} baris`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="saldo-stok.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadListExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'Kode', key: 'code' },
      { header: 'Nama Produk', key: 'name' },
      { header: 'Kategori', key: 'category' },
      { header: 'Gudang', key: 'warehouse' },
      { header: 'Stok', key: 'quantity' },
      { header: 'Min. Stok', key: 'minimumStock' },
    ];

    const buffer = buildExcelBuffer('Saldo Stok', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="saldo-stok.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('stock-batches')
  getStockBatches(@Query('warehouseId') warehouseId?: string) {
    return this.inventoryService.getStockBatches(warehouseId);
  }

  @Get('expiring-batches')
  getExpiringBatches(@Query('withinDays') withinDays?: string) {
    return this.inventoryService.getExpiringBatches(
      withinDays ? Number(withinDays) : 365,
    );
  }

  @Get('stock-movements')
  getStockMovements() {
    return this.inventoryService.getStockMovements();
  }

  @Post('stock-in')
  stockIn(@Body() dto: StockInDto) {
    return this.inventoryService.stockIn(dto);
  }

  @Post('stock-out')
  stockOut(@Body() dto: StockOutDto) {
    return this.inventoryService.stockOut(dto);
  }

  @Post('stock-adjustment')
  stockAdjustment(@Body() dto: StockAdjustmentDto) {
    return this.inventoryService.stockAdjustment(dto);
  }

  @Get('reorder-alerts')
  getReorderAlerts() {
    return this.inventoryService.getReorderAlerts();
  }
}
