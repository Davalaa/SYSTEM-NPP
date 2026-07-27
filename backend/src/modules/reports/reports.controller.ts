import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildSalesDetailReportPdf } from '../pdf/templates/sales-detail-report-template';
import { buildPurchaseDetailReportPdf } from '../pdf/templates/purchase-detail-report-template';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';
import { RequireModule } from '../auth/decorators/require-module.decorator';

function formatRupiah(value: number): string {
  return (
    'Rp ' +
    Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })
  );
}

function formatDate(date: Date | string | null): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// `to`/asOfDate datang dari <input type="date"> sebagai "YYYY-MM-DD" —
// new Date(str) parse itu jadi tengah malam AWAL hari itu (00:00:00 UTC),
// jadi transaksi di hari yang sama (jam berapa pun) ke-exclude dari filter
// `lte`. Set ke akhir hari (23:59:59.999) supaya tanggal yang dipilih user
// benar-benar tercakup penuh. Dipakai HANYA untuk batas akhir (`to`/
// asOfDate) — batas awal (`from`) sudah benar apa adanya karena `gte` dari
// tengah malam awal hari memang yang diinginkan.
function parseToDate(dateStr?: string): Date | undefined {
  if (!dateStr) return undefined;
  const d = new Date(dateStr);
  d.setUTCHours(23, 59, 59, 999);
  return d;
}

function formatDateTime(date: Date | string | null): string {
  if (!date) return '-';
  return new Date(date).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const movementTypeLabel: Record<string, string> = {
  IN: 'Masuk',
  OUT: 'Keluar',
  ADJUSTMENT: 'Penyesuaian',
};

function formatPeriod(from?: string, to?: string): string {
  if (!from && !to) return 'Semua periode';
  return `Periode: ${from ? formatDate(from) : '...'} s/d ${to ? formatDate(to) : '...'}`;
}

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
@RequireModule('reports')
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get('ar-aging')
  getArAging() {
    return this.reportsService.getArAging();
  }

  @Get('ap-aging')
  getApAging() {
    return this.reportsService.getApAging();
  }

  @Get('expenses')
  getExpenses(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.getExpenseReport({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
  }

  @Get('income')
  getIncome(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.getIncomeReport({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
  }

  // ─── Export: Income ─────────────────────────────────────────────

  private async buildIncomeRows(from?: string, to?: string) {
    const report = await this.reportsService.getIncomeReport({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });

    const rows = report.byCustomer.flatMap((c: any) =>
      c.items.map((item: any) => ({
        date: formatDate(item.date),
        refNo: item.refNo,
        customerName: c.customerName,
        invoiceNo: item.invoiceNo,
        salesOrderNo: item.salesOrderNo,
        method: item.method,
        amount: formatRupiah(item.amount),
        createdBy: item.createdBy,
      })),
    );

    return { report, rows };
  }

  @Get('income/pdf')
  async downloadIncomePdf(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const { report, rows } = await this.buildIncomeRows(from, to);
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Tanggal', key: 'date', width: 60 },
      { header: 'No. Pembayaran', key: 'refNo', width: 80 },
      { header: 'Customer', key: 'customerName', width: '*' },
      { header: 'No. Invoice', key: 'invoiceNo', width: 70 },
      { header: 'No. SO', key: 'salesOrderNo', width: 70 },
      { header: 'Metode', key: 'method', width: 55 },
      { header: 'Jumlah', key: 'amount', align: 'right', width: 75 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'LAPORAN PEMASUKAN',
      docSubtitle: formatPeriod(from, to),
      columns,
      rows,
      summaryLines: [
        { label: 'Total Transaksi', value: String(report.totalTransactions) },
        {
          label: 'Grand Total',
          value: formatRupiah(report.grandTotal),
          bold: true,
        },
      ],
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-pemasukan.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('income/excel')
  async downloadIncomeExcel(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const { rows } = await this.buildIncomeRows(from, to);

    const columns: ExcelColumn[] = [
      { header: 'Tanggal', key: 'date' },
      { header: 'No. Pembayaran', key: 'refNo' },
      { header: 'Customer', key: 'customerName' },
      { header: 'No. Invoice', key: 'invoiceNo' },
      { header: 'No. SO', key: 'salesOrderNo' },
      { header: 'Metode', key: 'method' },
      { header: 'Jumlah', key: 'amount' },
      { header: 'Dibuat Oleh', key: 'createdBy' },
    ];

    const buffer = buildExcelBuffer('Pemasukan', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-pemasukan.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Export: Expenses ────────────────────────────────────────────

  private async buildExpenseRows(from?: string, to?: string) {
    const report = await this.reportsService.getExpenseReport({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });

    const rows = report.categories.flatMap((cat: any) =>
      cat.items.map((item: any) => ({
        category: cat.label,
        date: formatDate(item.date),
        refNo: item.refNo,
        description: item.description,
        amount: formatRupiah(item.amount),
        createdBy: item.createdBy,
      })),
    );

    return { report, rows };
  }

  @Get('expenses/pdf')
  async downloadExpensesPdf(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const { report, rows } = await this.buildExpenseRows(from, to);
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Kategori', key: 'category', width: 110 },
      { header: 'Tanggal', key: 'date', width: 60 },
      { header: 'No. Referensi', key: 'refNo', width: 80 },
      { header: 'Deskripsi', key: 'description', width: '*' },
      { header: 'Jumlah', key: 'amount', align: 'right', width: 75 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'LAPORAN PENGELUARAN',
      docSubtitle: formatPeriod(from, to),
      columns,
      rows,
      summaryLines: [
        { label: 'Total Transaksi', value: String(report.totalTransactions) },
        ...report.categories.map((c: any) => ({
          label: c.label,
          value: formatRupiah(c.total),
        })),
        {
          label: 'Grand Total',
          value: formatRupiah(report.grandTotal),
          bold: true,
        },
      ],
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-pengeluaran.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('expenses/excel')
  async downloadExpensesExcel(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const { rows } = await this.buildExpenseRows(from, to);

    const columns: ExcelColumn[] = [
      { header: 'Kategori', key: 'category' },
      { header: 'Tanggal', key: 'date' },
      { header: 'No. Referensi', key: 'refNo' },
      { header: 'Deskripsi', key: 'description' },
      { header: 'Jumlah', key: 'amount' },
      { header: 'Dibuat Oleh', key: 'createdBy' },
    ];

    const buffer = buildExcelBuffer('Pengeluaran', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-pengeluaran.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Export: AR / AP Aging ───────────────────────────────────────

  private buildAgingRow(row: any, nameKey: string, noKey: string) {
    return {
      no: row[noKey],
      name: row[nameKey],
      dueDate: formatDate(row.dueDate),
      daysOverdue: row.daysOverdue,
      current: formatRupiah(row.current),
      days1to30: formatRupiah(row.days1to30),
      days31to60: formatRupiah(row.days31to60),
      days61to90: formatRupiah(row.days61to90),
      daysOver90: formatRupiah(row.daysOver90),
      amount: formatRupiah(row.amount),
    };
  }

  private agingColumns(idHeader: string, nameHeader: string): ReportColumn[] {
    return [
      { header: idHeader, key: 'no', width: 65 },
      { header: nameHeader, key: 'name', width: '*' },
      { header: 'Jatuh Tempo', key: 'dueDate', width: 55 },
      { header: 'Lewat (hr)', key: 'daysOverdue', align: 'right', width: 45 },
      { header: 'Current', key: 'current', align: 'right', width: 65 },
      { header: '1-30', key: 'days1to30', align: 'right', width: 60 },
      { header: '31-60', key: 'days31to60', align: 'right', width: 60 },
      { header: '61-90', key: 'days61to90', align: 'right', width: 60 },
      { header: '>90', key: 'daysOver90', align: 'right', width: 60 },
    ];
  }

  private agingExcelColumns(
    idHeader: string,
    nameHeader: string,
  ): ExcelColumn[] {
    return [
      { header: idHeader, key: 'no' },
      { header: nameHeader, key: 'name' },
      { header: 'Jatuh Tempo', key: 'dueDate' },
      { header: 'Hari Terlambat', key: 'daysOverdue' },
      { header: 'Current', key: 'current' },
      { header: '1-30 Hari', key: 'days1to30' },
      { header: '31-60 Hari', key: 'days31to60' },
      { header: '61-90 Hari', key: 'days61to90' },
      { header: '>90 Hari', key: 'daysOver90' },
      { header: 'Total', key: 'amount' },
    ];
  }

  private agingSummaryLines(
    summary: any,
    totalLabel: string,
  ): {
    label: string;
    value: string;
    bold?: boolean;
  }[] {
    return [
      { label: 'Current', value: formatRupiah(summary.current) },
      { label: '1-30 hari', value: formatRupiah(summary.days1to30) },
      { label: '31-60 hari', value: formatRupiah(summary.days31to60) },
      { label: '61-90 hari', value: formatRupiah(summary.days61to90) },
      { label: '>90 hari', value: formatRupiah(summary.daysOver90) },
      { label: totalLabel, value: formatRupiah(summary.total), bold: true },
    ];
  }

  @Get('ar-aging/pdf')
  async downloadArAgingPdf(@Res() res: Response) {
    const report = await this.reportsService.getArAging();
    const company = await this.companySettings.get();
    const rows = report.details.map((r) =>
      this.buildAgingRow(r, 'customerName', 'invoiceNo'),
    );

    const docDefinition = buildReportPdf(company, {
      docTitle: 'LAPORAN AR AGING',
      docSubtitle: `Per tanggal ${formatDate(new Date())}`,
      columns: this.agingColumns('No. Invoice', 'Customer'),
      rows,
      summaryLines: this.agingSummaryLines(report.summary, 'Total Piutang'),
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-ar-aging.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('ar-aging/excel')
  async downloadArAgingExcel(@Res() res: Response) {
    const report = await this.reportsService.getArAging();
    const rows = report.details.map((r) =>
      this.buildAgingRow(r, 'customerName', 'invoiceNo'),
    );

    const buffer = buildExcelBuffer(
      'AR Aging',
      this.agingExcelColumns('No. Invoice', 'Customer'),
      rows,
    );
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-ar-aging.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('ap-aging/pdf')
  async downloadApAgingPdf(@Res() res: Response) {
    const report = await this.reportsService.getApAging();
    const company = await this.companySettings.get();
    const rows = report.details.map((r) =>
      this.buildAgingRow(r, 'vendorName', 'vendorBillNo'),
    );

    const docDefinition = buildReportPdf(company, {
      docTitle: 'LAPORAN AP AGING',
      docSubtitle: `Per tanggal ${formatDate(new Date())}`,
      columns: this.agingColumns('No. Faktur', 'Vendor'),
      rows,
      summaryLines: this.agingSummaryLines(report.summary, 'Total Hutang'),
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-ap-aging.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('ap-aging/excel')
  async downloadApAgingExcel(@Res() res: Response) {
    const report = await this.reportsService.getApAging();
    const rows = report.details.map((r) =>
      this.buildAgingRow(r, 'vendorName', 'vendorBillNo'),
    );

    const buffer = buildExcelBuffer(
      'AP Aging',
      this.agingExcelColumns('No. Faktur', 'Vendor'),
      rows,
    );
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-ap-aging.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Laporan Penjualan Detail ────────────────────────────────────

  @Get('sales-detail')
  async getSalesDetail(@Query('from') from?: string, @Query('to') to?: string) {
    const { totalInvoices, summary, range } =
      await this.reportsService.getSalesDetailReport({
        from: from ? new Date(from) : undefined,
        to: parseToDate(to),
      });

    return { totalInvoices, summary, range };
  }

  @Get('sales-detail/pdf')
  async downloadSalesDetailPdf(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const { invoices } = await this.reportsService.getSalesDetailReport({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
    const company = await this.companySettings.get();

    const docDefinition = buildSalesDetailReportPdf(
      company,
      invoices as any,
      formatPeriod(from, to),
    );

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-penjualan-detail.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('sales-detail/excel')
  async downloadSalesDetailExcel(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const { invoices } = await this.reportsService.getSalesDetailReport({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });

    const rows = invoices.flatMap((inv) =>
      inv.items.map((item) => ({
        invoiceNo: inv.invoiceNo,
        date: formatDate(inv.invoiceDate),
        customerCode: inv.customer.code,
        customerName: inv.customer.name,
        productCode: item.product.code,
        productName: item.product.name,
        quantity: item.quantity,
        unit: item.unit,
        price: formatRupiah(Number(item.price)),
        discount: `${Number(item.discount)}%`,
        taxRate: `${Number(item.taxRate)}%`,
        total: formatRupiah(Number(item.total)),
      })),
    );

    const columns: ExcelColumn[] = [
      { header: 'No. Invoice', key: 'invoiceNo' },
      { header: 'Tanggal', key: 'date' },
      { header: 'Kode Pelanggan', key: 'customerCode' },
      { header: 'Nama Pelanggan', key: 'customerName' },
      { header: 'Kd. Item', key: 'productCode' },
      { header: 'Nama Item', key: 'productName' },
      { header: 'Jumlah', key: 'quantity' },
      { header: 'Satuan', key: 'unit' },
      { header: 'Harga', key: 'price' },
      { header: 'Disc %', key: 'discount' },
      { header: 'PPN %', key: 'taxRate' },
      { header: 'Total', key: 'total' },
    ];

    const buffer = buildExcelBuffer('Penjualan Detail', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-penjualan-detail.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('purchase-detail')
  async getPurchaseDetail(@Query('from') from?: string, @Query('to') to?: string) {
    const { totalBills, summary, range } =
      await this.reportsService.getPurchaseDetailReport({
        from: from ? new Date(from) : undefined,
        to: parseToDate(to),
      });

    return { totalBills, summary, range };
  }

  @Get('purchase-detail/pdf')
  async downloadPurchaseDetailPdf(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const { bills } = await this.reportsService.getPurchaseDetailReport({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
    const company = await this.companySettings.get();

    const docDefinition = buildPurchaseDetailReportPdf(
      company,
      bills as any,
      formatPeriod(from, to),
    );

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-pembelian-detail.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('purchase-detail/excel')
  async downloadPurchaseDetailExcel(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const { bills } = await this.reportsService.getPurchaseDetailReport({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });

    const rows = bills.flatMap((bill) =>
      bill.items.map((item) => ({
        vendorBillNo: bill.vendorBillNo,
        date: formatDate(bill.billDate),
        vendorCode: bill.vendor.code,
        vendorName: bill.vendor.name,
        productCode: item.product.code,
        productName: item.product.name,
        quantity: item.quantity,
        unit: item.unit,
        price: formatRupiah(Number(item.price)),
        discount: `${Number(item.discount)}%`,
        taxRate: `${Number(item.taxRate)}%`,
        batchNumber: item.batchNumber ?? '-',
        expiryDate: formatDate(item.expiryDate),
        total: formatRupiah(Number(item.total)),
      })),
    );

    const columns: ExcelColumn[] = [
      { header: 'No. Faktur', key: 'vendorBillNo' },
      { header: 'Tanggal', key: 'date' },
      { header: 'Kode Vendor', key: 'vendorCode' },
      { header: 'Nama Vendor', key: 'vendorName' },
      { header: 'Kd. Item', key: 'productCode' },
      { header: 'Nama Item', key: 'productName' },
      { header: 'Jumlah', key: 'quantity' },
      { header: 'Satuan', key: 'unit' },
      { header: 'Harga', key: 'price' },
      { header: 'Disc %', key: 'discount' },
      { header: 'PPN %', key: 'taxRate' },
      { header: 'Batch', key: 'batchNumber' },
      { header: 'ED', key: 'expiryDate' },
      { header: 'Total', key: 'total' },
    ];

    const buffer = buildExcelBuffer('Pembelian Detail', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-pembelian-detail.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Laba Rugi & Margin ─────────────────────────────────────────────

  @Get('profit-loss')
  getProfitLoss(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.getProfitLoss({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
  }

  // Format 5-bagian sesuai template Excel resmi perusahaan (I Pendapatan,
  // II HPP/Laba Kotor, III Beban Usaha/Laba Usaha, IV Pendapatan-Beban Lain/
  // Laba Sebelum Pajak, V Pajak Penghasilan/Laba Setelah Pajak) — semua
  // angkanya sudah dihitung getProfitLoss() dari rollup GL per kelompok
  // akun (bukan dari breakdown ManualExpense/ManualIncome mentah), jadi
  // akun non-Beban/Pendapatan yang dipilih lewat Pengeluaran/Pemasukan
  // (mis. Bank Transit) tidak ikut kebawa ke laporan ini.
  private buildProfitLossRows(data: Awaited<ReturnType<ReportsService['getProfitLoss']>>) {
    return [
      { label: 'I. PENDAPATAN', value: null, bold: true },
      { label: 'Penjualan Bersih', value: data.pendapatan.penjualanBersih, indent: true },
      { label: 'II. HARGA POKOK PENJUALAN', value: data.hpp, bold: true },
      { label: 'LABA (RUGI) KOTOR', value: data.labaKotor, bold: true },
      { label: 'III. BEBAN USAHA', value: null, bold: true },
      { label: 'Beban Penjualan', value: data.bebanUsaha.bebanPenjualan, indent: true },
      { label: 'Beban Umum & Administrasi', value: data.bebanUsaha.bebanUmumAdmin.total, indent: true },
      { label: 'JUMLAH BEBAN USAHA', value: data.bebanUsaha.total, bold: true },
      { label: 'LABA (RUGI) USAHA', value: data.labaUsaha, bold: true },
      { label: 'IV. PENDAPATAN (BEBAN) LAIN LAIN', value: null, bold: true },
      { label: 'Pendapatan Lain', value: data.pendapatanBebanLain.pendapatanLain.total, indent: true },
      { label: 'Beban Lain', value: data.pendapatanBebanLain.bebanLain.total, indent: true },
      { label: 'JUMLAH PENDAPATAN (BEBAN) LAIN', value: data.pendapatanBebanLain.net, bold: true },
      { label: 'LABA (RUGI) SEBELUM PAJAK', value: data.labaSebelumPajak, bold: true },
      { label: 'V. PAJAK PENGHASILAN', value: null, bold: true },
      { label: 'Pajak Kini', value: data.pajakPenghasilan.pajakKini, indent: true },
      { label: 'JUMLAH PAJAK PENGHASILAN', value: data.pajakPenghasilan.total, bold: true },
      { label: 'LABA (RUGI) SETELAH PAJAK', value: data.labaSetelahPajak, bold: true },
    ];
  }

  @Get('profit-loss/pdf')
  async downloadProfitLossPdf(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getProfitLoss({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Keterangan', key: 'label' },
      { header: 'Jumlah', key: 'value', align: 'right', width: 150 },
    ];
    const rows = this.buildProfitLossRows(data).map((r) => ({
      label: r.indent ? `    ${r.label}` : r.label,
      value: r.value === null ? '' : formatRupiah(r.value),
      bold: r.bold,
    }));

    const docDefinition = buildReportPdf(company, {
      docTitle: 'LAPORAN LABA RUGI',
      docSubtitle: formatPeriod(from, to),
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-laba-rugi.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('profit-loss/excel')
  async downloadProfitLossExcel(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getProfitLoss({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });

    const columns: ExcelColumn[] = [
      { header: 'Keterangan', key: 'label' },
      { header: 'Jumlah', key: 'value' },
    ];
    const rows = this.buildProfitLossRows(data).map((r) => ({
      label: r.indent ? `    ${r.label}` : r.label,
      value: r.value === null ? '' : r.value,
    }));

    const buffer = buildExcelBuffer('Laba Rugi', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-laba-rugi.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Neraca Resmi (format lengkap sesuai Excel) ───────────────────────

  private buildFormalBalanceSheetRows(data: Awaited<ReturnType<ReportsService['getBalanceSheet']>>) {
    const al = data.aktiva.aktivaLancar;
    const at = data.aktiva.aktivaTetap;
    const kl = data.kewajibanDanEkuitas.kewajibanLancar;
    const eq = data.kewajibanDanEkuitas.ekuitas;

    return [
      { label: 'AKTIVA', value: null, bold: true },
      { label: 'Aktiva Lancar', value: null, bold: true },
      { label: 'Kas & Setara Kas', value: al.kasSetaraKas, indent: true },
      { label: 'Investasi', value: al.investasi, indent: true },
      { label: 'Piutang Usaha', value: al.piutangUsaha, indent: true },
      { label: 'Piutang Pegawai', value: al.piutangPegawai, indent: true },
      { label: 'Piutang Lain-lain', value: al.piutangLainLain, indent: true },
      { label: 'Uang Muka', value: al.uangMuka, indent: true },
      { label: 'Persediaan', value: al.persediaan, indent: true },
      { label: 'Biaya Dibayar Dimuka', value: al.biayaDibayarDimuka, indent: true },
      { label: 'Pajak Dibayar Dimuka', value: al.pajakDibayarDimuka, indent: true },
      { label: 'TOTAL AKTIVA LANCAR', value: al.total, bold: true },
      { label: 'Aktiva Tetap', value: null, bold: true },
      { label: 'Tanah', value: at.tanah, indent: true },
      { label: 'Gedung', value: at.gedung, indent: true },
      { label: 'Kendaraan', value: at.kendaraan, indent: true },
      { label: 'Peralatan Kantor', value: at.peralatanKantor, indent: true },
      { label: 'Perabot Kantor', value: at.perabotKantor, indent: true },
      { label: 'Akumulasi Penyusutan', value: at.akumulasiPenyusutan, indent: true },
      { label: 'TOTAL AKTIVA TETAP (NET)', value: at.total, bold: true },
      { label: 'TOTAL AKTIVA', value: data.aktiva.totalAktiva, bold: true },
      { label: 'KEWAJIBAN & EKUITAS', value: null, bold: true },
      { label: 'Kewajiban Lancar', value: null, bold: true },
      { label: 'Utang Usaha', value: kl.utangSupplier, indent: true },
      { label: 'Pajak Yang Masih Harus Dibayar', value: kl.utangPajak, indent: true },
      { label: 'Beban Yang Masih Harus Dibayar', value: kl.biayaYMHDibayar, indent: true },
      { label: 'Utang Lain', value: kl.utangLainLain, indent: true },
      { label: 'TOTAL KEWAJIBAN LANCAR', value: kl.total, bold: true },
      { label: 'Kewajiban Jk Panjang', value: 0, bold: true },
      { label: 'Ekuitas', value: null, bold: true },
      { label: 'Modal', value: eq.modal, indent: true },
      { label: 'Laba (Rugi) Ditahan', value: eq.saldoLaba, indent: true },
      { label: 'Laba (Rugi) Tahun Berjalan', value: eq.labaTahunBerjalan, indent: true },
      { label: 'Saldo Awal Migrasi (Piutang/Hutang Awal)', value: eq.saldoAwalMigrasi, indent: true },
      { label: 'TOTAL EKUITAS', value: eq.total, bold: true },
      {
        label: 'TOTAL KEWAJIBAN & EKUITAS',
        value: data.kewajibanDanEkuitas.totalKewajibanDanEkuitas,
        bold: true,
      },
    ];
  }

  @Get('balance-sheet-formal')
  getBalanceSheetFormal(@Query('asOfDate') asOfDate?: string) {
    return this.reportsService.getBalanceSheet(parseToDate(asOfDate));
  }

  @Get('balance-sheet-formal/pdf')
  async downloadBalanceSheetFormalPdf(
    @Query('asOfDate') asOfDate: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getBalanceSheet(parseToDate(asOfDate));
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Keterangan', key: 'label' },
      { header: 'Jumlah', key: 'value', align: 'right', width: 150 },
    ];
    const rows = this.buildFormalBalanceSheetRows(data).map((r) => ({
      label: r.indent ? `    ${r.label}` : r.label,
      value: r.value === null ? '' : formatRupiah(r.value),
      bold: r.bold,
    }));

    const docDefinition = buildReportPdf(company, {
      docTitle: 'NERACA',
      docSubtitle: `Per Tanggal: ${formatDate(data.asOfDate)}`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="neraca-resmi.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('balance-sheet-formal/excel')
  async downloadBalanceSheetFormalExcel(
    @Query('asOfDate') asOfDate: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getBalanceSheet(parseToDate(asOfDate));

    const columns: ExcelColumn[] = [
      { header: 'Keterangan', key: 'label' },
      { header: 'Jumlah', key: 'value' },
    ];
    const rows = this.buildFormalBalanceSheetRows(data).map((r) => ({
      label: r.indent ? `    ${r.label}` : r.label,
      value: r.value === null ? '' : r.value,
    }));

    const buffer = buildExcelBuffer('Neraca', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="neraca-resmi.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Laporan Arus Kas ────────────────────────────────────────────────

  @Get('cash-flow')
  getCashFlow(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.getCashFlowStatement({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
  }

  @Get('cash-flow/pdf')
  async downloadCashFlowPdf(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getCashFlowStatement({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Keterangan', key: 'label' },
      { header: 'Jumlah', key: 'value', align: 'right', width: 150 },
    ];

    const rows = [
      { label: 'I. AKTIVITAS OPERASI', value: '' },
      { label: 'Laba (Rugi) Sebelum Pajak Penghasilan', value: formatRupiah(data.aktivitasOperasi.labaSebelumPajak) },
      { label: '   Penyusutan Aset Tetap', value: formatRupiah(data.aktivitasOperasi.penyesuaian.penyusutan) },
      { label: 'Arus Kas Operasi Sebelum Perubahan Modal Kerja', value: formatRupiah(data.aktivitasOperasi.arusKasSebelumModalKerja) },
      { label: 'Perubahan Modal Kerja:', value: '' },
      { label: '   Piutang Usaha', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.piutangUsaha) },
      { label: '   Piutang Pegawai', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.piutangPegawai) },
      { label: '   Piutang Lain-lain', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.piutangLainLain) },
      { label: '   Uang Muka', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.uangMuka) },
      { label: '   Persediaan', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.persediaan) },
      { label: '   Biaya Dibayar Dimuka', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.biayaDibayarDimuka) },
      { label: '   Pajak Dibayar Dimuka', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.pajakDibayarDimuka) },
      { label: '   Hutang Usaha', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.hutangUsaha) },
      { label: '   Hutang Lain', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.hutangLain) },
      { label: '   Pajak Yang Masih Harus Dibayar', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.pajakYMHDibayar) },
      { label: '   Beban Yang Masih Harus Dibayar', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.bebanYMHDibayar) },
      { label: '   Beban Pajak', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.bebanPajak) },
      { label: '   Akun Operasi Lainnya', value: formatRupiah(data.aktivitasOperasi.perubahanModalKerja.lainnyaOperasi) },
      { label: 'KAS BERSIH DARI OPERASI', value: formatRupiah(data.aktivitasOperasi.kasNetOperasi) },
      { label: '', value: '' },
      { label: 'II. AKTIVITAS INVESTASI', value: '' },
      { label: 'Pembelian Aset Tetap', value: formatRupiah(data.aktivitasInvestasi.pembelianAsetTetap) },
      { label: 'Penjualan Aset Tetap', value: formatRupiah(data.aktivitasInvestasi.penjualanAsetTetap) },
      { label: 'KAS BERSIH DARI INVESTASI', value: formatRupiah(data.aktivitasInvestasi.kasNetInvestasi) },
      { label: '', value: '' },
      { label: 'III. AKTIVITAS PENDANAAN', value: '' },
      { label: 'Penambahan Modal', value: formatRupiah(data.aktivitasPendanaan.penambahanModal) },
      { label: 'Pinjaman Bank', value: formatRupiah(data.aktivitasPendanaan.pinjaman) },
      { label: 'Pembayaran Dividen', value: formatRupiah(data.aktivitasPendanaan.dividen) },
      { label: 'KAS BERSIH DARI PENDANAAN', value: formatRupiah(data.aktivitasPendanaan.kasNetPendanaan) },
      { label: '', value: '' },
      { label: 'KENAIKAN (PENURUNAN) KAS BERSIH', value: formatRupiah(data.kenaikankasTotal) },
      { label: 'Kas & Setara Kas Awal Periode', value: formatRupiah(data.kasAwal) },
      { label: 'KAS & SETARA KAS AKHIR PERIODE', value: formatRupiah(data.kasAkhir) },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'LAPORAN ARUS KAS',
      docSubtitle: formatPeriod(from, to),
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-arus-kas.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Laporan Perubahan Ekuitas ────────────────────────────────────────

  @Get('equity-statement')
  getEquityStatement(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.getEquityStatement({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
  }

  @Get('equity-statement/pdf')
  async downloadEquityStatementPdf(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getEquityStatement({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Keterangan', key: 'label', width: '*' },
      { header: 'Modal Saham', key: 'modal', align: 'right', width: 110 },
      { header: 'Laba Ditahan', key: 'labaDitahan', align: 'right', width: 110 },
      { header: 'Jumlah Ekuitas', key: 'total', align: 'right', width: 110 },
    ];

    const t = data.tabel;
    const rows = [
      { label: t.saldoAwal.label, modal: formatRupiah(t.saldoAwal.modal), labaDitahan: formatRupiah(t.saldoAwal.labaDitahan), total: formatRupiah(t.saldoAwal.total) },
      { label: t.setoranModal.label, modal: formatRupiah(t.setoranModal.modal), labaDitahan: '-', total: formatRupiah(t.setoranModal.total) },
      { label: t.labaTahunBerjalan.label, modal: '-', labaDitahan: formatRupiah(t.labaTahunBerjalan.labaDitahan), total: formatRupiah(t.labaTahunBerjalan.total) },
      { label: t.saldoAkhir.label, modal: formatRupiah(t.saldoAkhir.modal), labaDitahan: formatRupiah(t.saldoAkhir.labaDitahan), total: formatRupiah(t.saldoAkhir.total) },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'LAPORAN PERUBAHAN EKUITAS',
      docSubtitle: formatPeriod(from, to),
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-perubahan-ekuitas.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('equity-statement/excel')
  async downloadEquityStatementExcel(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getEquityStatement({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });

    const columns: ExcelColumn[] = [
      { header: 'Pemegang Saham', key: 'label' },
      { header: 'Saldo Awal', key: 'saldoAwal' },
      { header: 'Setoran', key: 'setoran' },
      { header: 'Saldo Akhir', key: 'saldoAkhir' },
    ];

    const t = data.tabel;
    const rows = [
      ...data.perShareholder.map((s) => ({
        label: s.name,
        saldoAwal: s.saldoAwal,
        setoran: s.setoran,
        saldoAkhir: s.saldoAkhir,
      })),
      { label: t.saldoAwal.label, saldoAwal: t.saldoAwal.total, setoran: '', saldoAkhir: '' },
      { label: t.labaTahunBerjalan.label, saldoAwal: '', setoran: '', saldoAkhir: t.labaTahunBerjalan.total },
      { label: t.saldoAkhir.label, saldoAwal: '', setoran: '', saldoAkhir: t.saldoAkhir.total },
    ];

    const buffer = buildExcelBuffer('Perubahan Ekuitas', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-perubahan-ekuitas.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Catatan Laporan Keuangan (16 catatan persis sesuai Excel) ────────

  private parseFinancialNotesParams(asOfDate?: string, from?: string, to?: string) {
    const asOf = parseToDate(asOfDate) ?? new Date();
    const fromDate = from ? new Date(from) : new Date(asOf.getFullYear(), 0, 1);
    const toDate = parseToDate(to) ?? asOf;
    return { asOfDate: asOf, from: fromDate, to: toDate };
  }

  private buildFinancialNotesRows(
    data: Awaited<ReturnType<ReportsService['getFinancialNotes']>>,
  ) {
    const rows: Array<{ catatan: string; label: string; value: number | null; indent: number }> = [];
    const add = (catatan: string, label: string, value: number | null, indent = 0) =>
      rows.push({ catatan, label, value, indent });

    add('1', 'KAS & SETARA KAS', null, 0);
    add('', 'KAS', null, 1);
    data.note1KasSetaraKas.kas.forEach((a) => add('', a.name, a.balance, 2));
    add('', 'BANK', null, 1);
    data.note1KasSetaraKas.bank.forEach((a) => add('', a.name, a.balance, 2));
    add('', 'Total Kas & Setara Kas', data.note1KasSetaraKas.total, 1);

    add('2', 'Piutang Usaha', data.note2PiutangUsaha, 0);
    add('3', 'Persediaan Barang Dagang', data.note3Persediaan, 0);

    add('4', 'Pajak Dibayar Dimuka', null, 0);
    add('', 'Pajak Dimuka PPN', data.note4PajakDibayarDimuka.pajakDimukaPPN, 1);

    add('5', 'Aktiva Tetap (Net)', null, 0);
    add('', 'Harga Perolehan', null, 1);
    add('', 'Kendaraan', data.note5AktivaTetap.hargaPerolehan.kendaraan, 2);
    add('', 'Peralatan Kantor', data.note5AktivaTetap.hargaPerolehan.peralatanKantor, 2);
    add('', 'Perabot Kantor', data.note5AktivaTetap.hargaPerolehan.perabotKantor, 2);
    add('', 'Total Harga Perolehan', data.note5AktivaTetap.hargaPerolehan.total, 1);
    add('', 'Akumulasi Penyusutan', null, 1);
    add('', 'Kendaraan', data.note5AktivaTetap.akumulasiPenyusutan.kendaraan, 2);
    add('', 'Peralatan Kantor', data.note5AktivaTetap.akumulasiPenyusutan.peralatanKantor, 2);
    add('', 'Perabot Kantor', data.note5AktivaTetap.akumulasiPenyusutan.perabotKantor, 2);
    add('', 'Total Penyusutan', data.note5AktivaTetap.akumulasiPenyusutan.total, 1);
    add('', 'Nilai Buku', data.note5AktivaTetap.nilaiBuku, 1);

    add('6', 'Hutang Usaha', data.note6HutangUsaha, 0);

    add('7', 'Pajak Yang Masih Harus Dibayar', null, 0);
    add('', 'PPN', data.note7PajakYMHDibayar.ppn, 1);
    add('', 'PPh Pasal 21', data.note7PajakYMHDibayar.pph21, 1);
    add('', 'PPh Pasal 23', data.note7PajakYMHDibayar.pph23, 1);
    add('', 'PPh Pasal 4(2)', data.note7PajakYMHDibayar.pph4a2, 1);
    add('', 'PPh Pasal 25', data.note7PajakYMHDibayar.pph25, 1);
    add('', 'PPh Pasal 29', data.note7PajakYMHDibayar.pph29, 1);
    add('', 'PBB', data.note7PajakYMHDibayar.pbb, 1);
    add('', 'Total Hutang Pajak', data.note7PajakYMHDibayar.total, 1);

    add('8', 'Beban Masih Harus Dibayar', null, 0);
    add('', 'Biaya Konsultan', data.note8BebanYMHDibayar.biayaKonsultan, 1);
    add('', 'Komisi Penjualan', data.note8BebanYMHDibayar.komisiPenjualan, 1);
    add('', 'Biaya Operasional Lainnya', data.note8BebanYMHDibayar.biayaOperasionalLainnya, 1);
    add('', 'Total Beban Masih Harus Dibayar', data.note8BebanYMHDibayar.total, 1);

    add('9', 'Hutang Lain', null, 0);
    add('', 'Uang Muka Penjualan', data.note9HutangLain.uangMukaPenjualan, 1);
    add('', 'Utang Leasing', data.note9HutangLain.utangLeasing, 1);
    add('', 'Utang Pemegang Saham', data.note9HutangLain.utangPemegangSaham, 1);
    add('', 'Utang Lainnya', data.note9HutangLain.utangLainnya, 1);
    add('', 'Total Hutang Lain', data.note9HutangLain.total, 1);

    add('10', 'Ekuitas', null, 0);
    add('', 'Modal', null, 1);
    add('', 'Tn. Edy Joko Riyanta', data.note10Ekuitas.modal.edyJokoRiyanta, 2);
    add('', 'Ny. Zulmi Natria Helfi', data.note10Ekuitas.modal.zulmiNatriaHelfi, 2);
    add('', 'Ny. Winarti', data.note10Ekuitas.modal.winarti, 2);
    add('', 'Total Modal', data.note10Ekuitas.modal.total, 1);
    add('', 'Laba Ditahan Tahun Lalu', data.note10Ekuitas.labaDitahanTahunLalu, 1);
    add('', 'Laba (Rugi) Tahun Berjalan', data.note10Ekuitas.labaTahunBerjalan, 1);
    add('', 'Total Ekuitas', data.note10Ekuitas.total, 1);

    add('11', 'Penjualan', data.note11Penjualan, 0);
    add('12', 'Harga Pokok Penjualan', data.note12HargaPokokPenjualan, 0);
    add('13', 'Beban Penjualan', data.note13BebanPenjualan, 0);
    add('14', 'Beban Administrasi & Umum', data.note14BebanAdminUmum, 0);
    add('15', 'Pendapatan Lain', data.note15PendapatanLain, 0);
    add('16', 'Beban Lain', data.note16BebanLain, 0);

    return rows;
  }

  @Get('financial-notes')
  getFinancialNotes(
    @Query('asOfDate') asOfDate?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reportsService.getFinancialNotes(
      this.parseFinancialNotesParams(asOfDate, from, to),
    );
  }

  @Get('financial-notes/pdf')
  async downloadFinancialNotesPdf(
    @Query('asOfDate') asOfDate: string | undefined,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const params = this.parseFinancialNotesParams(asOfDate, from, to);
    const data = await this.reportsService.getFinancialNotes(params);
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Catatan', key: 'catatan', width: 45 },
      { header: 'Keterangan', key: 'label' },
      { header: 'Jumlah', key: 'value', align: 'right', width: 130 },
    ];
    const rows = this.buildFinancialNotesRows(data).map((r) => ({
      catatan: r.catatan,
      label: `${'  '.repeat(r.indent)}${r.label}`,
      value: r.value === null ? '' : formatRupiah(r.value),
    }));

    const docDefinition = buildReportPdf(company, {
      docTitle: 'CATATAN LAPORAN KEUANGAN',
      docSubtitle: `Per Tanggal: ${formatDate(params.asOfDate)}`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="catatan-laporan-keuangan.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('financial-notes/excel')
  async downloadFinancialNotesExcel(
    @Query('asOfDate') asOfDate: string | undefined,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const params = this.parseFinancialNotesParams(asOfDate, from, to);
    const data = await this.reportsService.getFinancialNotes(params);

    const columns: ExcelColumn[] = [
      { header: 'Catatan', key: 'catatan' },
      { header: 'Keterangan', key: 'label' },
      { header: 'Jumlah', key: 'value' },
    ];
    const rows = this.buildFinancialNotesRows(data).map((r) => ({
      catatan: r.catatan,
      label: `${'  '.repeat(r.indent)}${r.label}`,
      value: r.value === null ? '' : r.value,
    }));

    const buffer = buildExcelBuffer('Catatan Laporan Keuangan', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="catatan-laporan-keuangan.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Tracking Barang ────────────────────────────────────────────────


  @Get('stock-traceability')
  getStockTraceability(
    @Query('productId') productId: string,
    @Query('batchNumber') batchNumber?: string,
  ) {
    return this.reportsService.getStockTraceability(productId, batchNumber);
  }

  @Get('product-sales-activity')
  getProductSalesActivity(@Query('fromDate') fromDate?: string) {
    return this.reportsService.getProductSalesActivity(
      fromDate ? new Date(fromDate) : undefined,
    );
  }

  // ─── Export: Riwayat Barang (Stock Traceability) ───────────────────

  private buildTraceabilityRows(movements: {
    createdAt: Date;
    type: string;
    quantity: number;
    unit: string | null;
    warehouseName: string;
    batchNumber: string | null;
    referenceNo: string | null;
    note: string | null;
  }[]) {
    return movements.map((m) => ({
      date: formatDateTime(m.createdAt),
      type: movementTypeLabel[m.type] ?? m.type,
      quantity: `${m.quantity} ${m.unit ?? ''}`.trim(),
      warehouseName: m.warehouseName,
      batchNumber: m.batchNumber ?? '-',
      referenceNo: m.referenceNo ?? '-',
      note: m.note ?? '-',
    }));
  }

  @Get('stock-traceability/pdf')
  async downloadStockTraceabilityPdf(
    @Query('productId') productId: string,
    @Query('batchNumber') batchNumber: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getStockTraceability(
      productId,
      batchNumber,
    );
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Tanggal', key: 'date', width: 85 },
      { header: 'Tipe', key: 'type', width: 55 },
      { header: 'Jumlah', key: 'quantity', align: 'right', width: 60 },
      { header: 'Gudang', key: 'warehouseName', width: 80 },
      { header: 'Batch', key: 'batchNumber', width: 70 },
      { header: 'No. Referensi', key: 'referenceNo', width: 70 },
      { header: 'Catatan', key: 'note', width: '*' },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'RIWAYAT PERGERAKAN BARANG',
      docSubtitle: data.product
        ? `${data.product.code} — ${data.product.name}${batchNumber ? ` (Batch: ${batchNumber})` : ''}`
        : 'Produk tidak ditemukan',
      columns,
      rows: this.buildTraceabilityRows(data.movements),
      summaryLines: [
        { label: 'Total Pergerakan', value: String(data.movements.length) },
      ],
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="riwayat-barang-${data.product?.code ?? productId}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('stock-traceability/excel')
  async downloadStockTraceabilityExcel(
    @Query('productId') productId: string,
    @Query('batchNumber') batchNumber: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getStockTraceability(
      productId,
      batchNumber,
    );

    const columns: ExcelColumn[] = [
      { header: 'Tanggal', key: 'date' },
      { header: 'Tipe', key: 'type' },
      { header: 'Jumlah', key: 'quantity' },
      { header: 'Gudang', key: 'warehouseName' },
      { header: 'Batch', key: 'batchNumber' },
      { header: 'No. Referensi', key: 'referenceNo' },
      { header: 'Catatan', key: 'note' },
    ];

    const buffer = buildExcelBuffer(
      'Riwayat Barang',
      columns,
      this.buildTraceabilityRows(data.movements),
    );
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="riwayat-barang-${data.product?.code ?? productId}.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // ─── Export: Aktivitas Penjualan Produk ─────────────────────────────

  private buildSalesActivityRows(rows: {
    code: string;
    name: string;
    category: string | null;
    lastSaleDate: string | Date | null;
    totalQtySinceFrom: number;
    soldSinceFrom: boolean;
  }[]) {
    return rows.map((r) => ({
      code: r.code,
      name: r.name,
      category: r.category ?? '-',
      lastSaleDate: formatDate(r.lastSaleDate),
      totalQtySinceFrom: r.totalQtySinceFrom,
      status: r.soldSinceFrom ? 'Sudah Terjual' : 'Belum Terjual',
    }));
  }

  @Get('product-sales-activity/pdf')
  async downloadProductSalesActivityPdf(
    @Query('fromDate') fromDate: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getProductSalesActivity(
      fromDate ? new Date(fromDate) : undefined,
    );
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Kode', key: 'code', width: 60 },
      { header: 'Nama Produk', key: 'name', width: '*' },
      { header: 'Kategori', key: 'category', width: 70 },
      { header: 'Terakhir Terjual', key: 'lastSaleDate', width: 70 },
      { header: 'Qty Terjual', key: 'totalQtySinceFrom', align: 'right', width: 55 },
      { header: 'Status', key: 'status', width: 65 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'AKTIVITAS PENJUALAN PRODUK',
      docSubtitle: data.fromDate
        ? `Sejak ${formatDate(data.fromDate)}`
        : 'Semua periode',
      columns,
      rows: this.buildSalesActivityRows(data.rows),
      summaryLines: [
        { label: 'Total Produk', value: String(data.totalProducts) },
        { label: 'Belum Terjual', value: String(data.notSoldSinceCount) },
      ],
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="aktivitas-penjualan-produk.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('product-sales-activity/excel')
  async downloadProductSalesActivityExcel(
    @Query('fromDate') fromDate: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportsService.getProductSalesActivity(
      fromDate ? new Date(fromDate) : undefined,
    );

    const columns: ExcelColumn[] = [
      { header: 'Kode', key: 'code' },
      { header: 'Nama Produk', key: 'name' },
      { header: 'Kategori', key: 'category' },
      { header: 'Terakhir Terjual', key: 'lastSaleDate' },
      { header: 'Qty Terjual', key: 'totalQtySinceFrom' },
      { header: 'Status', key: 'status' },
    ];

    const buffer = buildExcelBuffer(
      'Aktivitas Penjualan',
      columns,
      this.buildSalesActivityRows(data.rows),
    );
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="aktivitas-penjualan-produk.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
