import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { JournalRefType } from '@prisma/client';
import { AccountingService } from './accounting.service';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { ConfirmPpnSettlementDto } from './dto/confirm-ppn-settlement.dto';
import { AccrueTaxLiabilityDto } from './dto/accrue-tax-liability.dto';
import { ConfirmAnnualTaxSettlementDto } from './dto/confirm-annual-tax-settlement.dto';

const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatRupiah(value: number): string {
  return (
    'Rp ' +
    Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })
  );
}

// `to` di-set ke akhir hari (23:59:59.999) supaya transaksi di tanggal `to`
// itu sendiri ikut terhitung — `new Date("YYYY-MM-DD")` polos jatuh ke awal
// hari (UTC midnight), sama seperti bug yang sudah diperbaiki di
// reports.controller.ts.
function parseToDate(dateStr?: string): Date | undefined {
  if (!dateStr) return undefined;
  const d = new Date(dateStr);
  d.setUTCHours(23, 59, 59, 999);
  return d;
}

@Controller('accounting')
@RequireModule('accounting')
export class AccountingController {
  constructor(
    private readonly service: AccountingService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get('coa')
  getCoA() {
    return this.service.getCoA();
  }

  @Get('trial-balance')
  getTrialBalance(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.getTrialBalance({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
  }

  @Get('journals')
  findAll(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('refType') refType?: string,
    @Query('refId') refId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.findAllJournals({
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
      refType: refType ? (refType as JournalRefType) : undefined,
      refId,
      search,
    });
  }

  @Get('ledger')
  getLedger(
    @Query('accountCode') accountCode: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.getLedgerByAccount({
      accountCode,
      from: from ? new Date(from) : undefined,
      to: parseToDate(to),
    });
  }

  @Post('tax-liability/accrue')
  accrueTaxLiability(
    @Body() dto: AccrueTaxLiabilityDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.accrueTaxLiability(
      dto.taxType,
      dto.amount,
      dto.note,
      user.id,
    );
  }

  @Get('tax-liability/history')
  getTaxLiabilityHistory() {
    return this.service.getTaxLiabilityHistory();
  }

  @Get('ppn-settlement/history')
  getPpnSettlementHistory() {
    return this.service.getPpnSettlementHistory();
  }

  @Get('ppn-settlement/preview')
  previewPpnSettlement(
    @Query('month') month: string,
    @Query('year') year: string,
  ) {
    return this.service.previewPpnSettlement(Number(month), Number(year));
  }

  @Post('ppn-settlement/confirm')
  confirmPpnSettlement(
    @Body() dto: ConfirmPpnSettlementDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.confirmPpnSettlement(
      dto.month,
      dto.year,
      {
        bankAccountId: dto.bankAccountId,
        buktiSetorNo: dto.buktiSetorNo,
        note: dto.note,
      },
      user.id,
    );
  }

  @Get('pph-badan-settlement/preview')
  previewAnnualTaxSettlement(
    @Query('year') year: string,
    @Query('pajakKini') pajakKini: string,
  ) {
    return this.service.previewAnnualTaxSettlement(Number(year), Number(pajakKini));
  }

  @Post('pph-badan-settlement/confirm')
  confirmAnnualTaxSettlement(
    @Body() dto: ConfirmAnnualTaxSettlementDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.confirmAnnualTaxSettlement(
      dto.year,
      dto.pajakKini,
      dto.note,
      user.id,
    );
  }

  @Get('pph-badan-settlement/history')
  getAnnualTaxSettlementHistory() {
    return this.service.getAnnualTaxSettlementHistory();
  }

  @Get('cashflow/summary')
  summary() {
    return this.service.getCashflowSummary();
  }

  @Get('cashflow/projection')
  projection() {
    return this.service.getCashflowProjection();
  }

  @Get('cashflow/monthly')
  monthly(@Query('year') year?: string) {
    return this.service.getMonthlyCashflow(
      Number(year) || new Date().getFullYear(),
    );
  }

  private async buildCashflowRows(year: number) {
    const [monthly, { totalIn, totalOut, currentBalance }] = await Promise.all([
      this.service.getMonthlyCashflow(year),
      this.service.getCashflowSummary(),
    ]);

    const rows = monthly.map((m) => ({
      month: MONTHS[m.month - 1],
      cashIn: formatRupiah(m.cashIn),
      cashOut: formatRupiah(m.cashOut),
      net: formatRupiah(m.net),
    }));

    return { rows, totalIn, totalOut, currentBalance };
  }

  @Get('cashflow/pdf')
  async downloadCashflowPdf(
    @Query('year') year: string | undefined,
    @Res() res: Response,
  ) {
    const y = Number(year) || new Date().getFullYear();
    const { rows, totalIn, totalOut, currentBalance } =
      await this.buildCashflowRows(y);
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Bulan', key: 'month', width: '*' },
      { header: 'Cash In', key: 'cashIn', align: 'right', width: 110 },
      { header: 'Cash Out', key: 'cashOut', align: 'right', width: 110 },
      { header: 'Net', key: 'net', align: 'right', width: 110 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'LAPORAN CASHFLOW',
      docSubtitle: `Tahun ${y}`,
      columns,
      rows,
      summaryLines: [
        { label: 'Total Cash In (semua waktu)', value: formatRupiah(totalIn) },
        {
          label: 'Total Cash Out (semua waktu)',
          value: formatRupiah(totalOut),
        },
        {
          label: 'Saldo Saat Ini',
          value: formatRupiah(currentBalance),
          bold: true,
        },
      ],
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="laporan-cashflow-${y}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('cashflow/excel')
  async downloadCashflowExcel(
    @Query('year') year: string | undefined,
    @Res() res: Response,
  ) {
    const y = Number(year) || new Date().getFullYear();
    const { rows } = await this.buildCashflowRows(y);

    const columns: ExcelColumn[] = [
      { header: 'Bulan', key: 'month' },
      { header: 'Cash In', key: 'cashIn' },
      { header: 'Cash Out', key: 'cashOut' },
      { header: 'Net', key: 'net' },
    ];

    const buffer = buildExcelBuffer(`Cashflow ${y}`, columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-cashflow-${y}.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
