import { OpeningBalanceService } from './opening-balance.service';
import { OpeningBalanceItemsService } from '../opening-balance-items/opening-balance-items.service';
import { ReportsService } from '../reports/reports.service';
import { AccountingService } from '../accounting/accounting.service';
import { testPrisma } from '../../../test/integration/db';

// Test end-to-end: OpeningBalanceService -> pengaruhnya ke Neraca (Reports)
// & Cashflow (Accounting). Pakai pendekatan DELTA (nilai sebelum vs sesudah)
// supaya tidak bergantung pada data lain yang mungkin ada di database test.
describe('OpeningBalance + pengaruhnya ke Neraca & Cashflow (integration)', () => {
  const openingBalanceService = new OpeningBalanceService(testPrisma as any);
  const openingBalanceItemsService = new OpeningBalanceItemsService(testPrisma as any);
  const accountingService = new AccountingService(testPrisma as any, openingBalanceService, openingBalanceItemsService);
  const reportsService = new ReportsService(testPrisma as any, openingBalanceService, openingBalanceItemsService, accountingService);

  afterEach(async () => {
    // reset ke default supaya tidak bocor ke test lain
    await openingBalanceService.update({ cashAndBank: 0, receivables: 0, payables: 0 });
  });

  it('default saldo awal adalah 0 untuk semua field', async () => {
    const ob = await openingBalanceService.get();
    expect(Number(ob.cashAndBank)).toBe(0);
    expect(Number(ob.receivables)).toBe(0);
    expect(Number(ob.payables)).toBe(0);
  });

  it('update() menyimpan nilai baru dan bisa dibaca ulang lewat get()', async () => {
    await openingBalanceService.update({
      cashAndBank: 10000000,
      receivables: 5000000,
      payables: 2000000,
    });

    const ob = await openingBalanceService.get();
    expect(Number(ob.cashAndBank)).toBe(10000000);
    expect(Number(ob.receivables)).toBe(5000000);
    expect(Number(ob.payables)).toBe(2000000);
  });

  // receivables/payables pada OpeningBalance singleton sudah vestigial —
  // piutang/hutang awal sekarang lewat sub-ledger OpeningBalanceItem, lihat
  // opening-balance-items.int-spec.ts. Di sini hanya cashAndBank yang dites.
  it('Neraca (Balance Sheet) menambahkan Kas & Bank saldo awal, bukan menimpa', async () => {
    await openingBalanceService.update({ asOfDate: '2020-01-01' });
    const before = await reportsService.getBalanceSheet();

    await openingBalanceService.update({ cashAndBank: 1000000 });
    const after = await reportsService.getBalanceSheet();

    expect(after.assets.cash - before.assets.cash).toBe(1000000);
    // Ekuitas = plug (Aset - Liabilitas), jadi ikut naik sesuai kas yang bertambah
    expect(after.equity.total - before.equity.total).toBe(1000000);
  });

  it('Neraca dengan asOfDate SEBELUM tanggal berlaku saldo awal TIDAK ikut menghitungnya', async () => {
    await openingBalanceService.update({
      asOfDate: '2026-06-01',
      cashAndBank: 5000000,
      receivables: 0,
      payables: 0,
    });

    const reportBeforeEffectiveDate = await reportsService.getBalanceSheet(new Date('2026-01-01'));
    const reportAfterEffectiveDate = await reportsService.getBalanceSheet(new Date('2026-12-31'));

    expect(reportAfterEffectiveDate.assets.cash - reportBeforeEffectiveDate.assets.cash).toBe(5000000);
  });

  it('Cashflow summary memasukkan saldo kas awal ke currentBalance', async () => {
    await openingBalanceService.update({ cashAndBank: 0 });
    const before = await accountingService.getCashflowSummary();

    await openingBalanceService.update({ cashAndBank: 7500000 });
    const after = await accountingService.getCashflowSummary();

    expect(after.currentBalance - before.currentBalance).toBe(7500000);
    expect(after.openingCash).toBe(7500000);
  });
});
