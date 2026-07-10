import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateUnitConversionDto } from './dto/create-unit-conversion.dto';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';
import { RequireModule } from '../auth/decorators/require-module.decorator';

function formatRupiah(value: number): string {
  return (
    'Rp ' +
    Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })
  );
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@ApiBearerAuth()
@Controller('products')
@RequireModule('products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.productsService.findAll(search, categoryId);
  }

  private async buildProductRows(search?: string, categoryId?: string) {
    const products = await this.productsService.findAll(search, categoryId);
    return products.map((p) => ({
      code: p.code,
      name: p.name,
      category: p.category?.name ?? '-',
      unit: p.unit,
      purchasePrice: formatRupiah(Number(p.purchasePrice)),
      sellingPrice: formatRupiah(Number(p.sellingPrice)),
      minimumStock: p.minimumStock,
    }));
  }

  @Get('export/pdf')
  async downloadProductsPdf(
    @Query('search') search: string | undefined,
    @Query('categoryId') categoryId: string | undefined,
    @Res() res: Response,
  ) {
    const rows = await this.buildProductRows(search, categoryId);
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Kode', key: 'code', width: 55 },
      { header: 'Nama Produk', key: 'name', width: '*' },
      { header: 'Kategori', key: 'category', width: 90 },
      { header: 'Satuan', key: 'unit', width: 55 },
      { header: 'Harga Beli', key: 'purchasePrice', align: 'right', width: 70 },
      { header: 'Harga Jual', key: 'sellingPrice', align: 'right', width: 70 },
      { header: 'Min. Stok', key: 'minimumStock', align: 'right', width: 45 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR PRODUK',
      docSubtitle: `Total: ${rows.length} produk`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    const categoryName = categoryId ? rows[0]?.category : undefined;
    const filename =
      categoryName && categoryName !== '-'
        ? `daftar-produk-${slugify(categoryName)}.pdf`
        : 'daftar-produk.pdf';
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadProductsExcel(
    @Query('search') search: string | undefined,
    @Query('categoryId') categoryId: string | undefined,
    @Res() res: Response,
  ) {
    const rows = await this.buildProductRows(search, categoryId);

    const columns: ExcelColumn[] = [
      { header: 'Kode', key: 'code' },
      { header: 'Nama Produk', key: 'name' },
      { header: 'Kategori', key: 'category' },
      { header: 'Satuan', key: 'unit' },
      { header: 'Harga Beli', key: 'purchasePrice' },
      { header: 'Harga Jual', key: 'sellingPrice' },
      { header: 'Min. Stok', key: 'minimumStock' },
    ];

    const buffer = buildExcelBuffer('Produk', columns, rows);
    const categoryName = categoryId ? rows[0]?.category : undefined;
    const filename =
      categoryName && categoryName !== '-'
        ? `daftar-produk-${slugify(categoryName)}.xlsx`
        : 'daftar-produk.xlsx';
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  private async buildPriceListRows(search?: string, categoryId?: string) {
    const products = await this.productsService.findAll(search, categoryId);
    return products.map((p) => ({
      code: p.code,
      name: p.name,
      category: p.category?.name ?? '-',
      unit: p.unit,
      sellingPrice: formatRupiah(Number(p.sellingPrice)),
    }));
  }

  // Daftar harga untuk dibagikan ke customer — hanya harga jual,
  // harga beli & min. stok (data internal) tidak ditampilkan.
  @Get('export/price-list/pdf')
  async downloadPriceListPdf(
    @Query('search') search: string | undefined,
    @Query('categoryId') categoryId: string | undefined,
    @Res() res: Response,
  ) {
    const rows = await this.buildPriceListRows(search, categoryId);
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Kode', key: 'code', width: 60 },
      { header: 'Nama Produk', key: 'name', width: '*' },
      { header: 'Kategori', key: 'category', width: 110 },
      { header: 'Satuan', key: 'unit', width: 70 },
      { header: 'Harga', key: 'sellingPrice', align: 'right', width: 90 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR HARGA PRODUK',
      docSubtitle: `Total: ${rows.length} produk`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-harga-produk.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/price-list/excel')
  async downloadPriceListExcel(
    @Query('search') search: string | undefined,
    @Query('categoryId') categoryId: string | undefined,
    @Res() res: Response,
  ) {
    const rows = await this.buildPriceListRows(search, categoryId);

    const columns: ExcelColumn[] = [
      { header: 'Kode', key: 'code' },
      { header: 'Nama Produk', key: 'name' },
      { header: 'Kategori', key: 'category' },
      { header: 'Satuan', key: 'unit' },
      { header: 'Harga', key: 'sellingPrice' },
    ];

    const buffer = buildExcelBuffer('Daftar Harga', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-harga-produk.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }

  @Get(':id/unit-conversions')
  listUnitConversions(@Param('id') id: string) {
    return this.productsService.listUnitConversions(id);
  }

  @Post(':id/unit-conversions')
  addUnitConversion(
    @Param('id') id: string,
    @Body() dto: CreateUnitConversionDto,
  ) {
    return this.productsService.addUnitConversion(id, dto);
  }

  @Delete(':id/unit-conversions/:conversionId')
  removeUnitConversion(
    @Param('id') id: string,
    @Param('conversionId') conversionId: string,
  ) {
    return this.productsService.removeUnitConversion(id, conversionId);
  }
}
