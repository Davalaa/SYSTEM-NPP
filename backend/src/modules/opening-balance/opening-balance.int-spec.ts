import { OpeningBalanceService } from './opening-balance.service';
import { OpeningBalanceItemsService } from '../opening-balance-items/opening-balance-items.service';
import { ReportsService } from '../reports/reports.service';
import { AccountingService } from '../accounting/accounting.service';
import { testPrisma, testAuditLogService, ensureChartOfAccountsSeeded } from '../../../test/integration/db';

// Test end-to-end: OpeningBalanceService.setCashAccounts() -> jurnal GL
// sungguhan (refType OPENING_BALANCE, Dr Bank / Cr Laba Belum Dibagi) ->
// pengaruhnya ke Neraca (Reports) & Cashflow (Accounting). Pakai pendekatan
// DELTA supaya tidak bergantung pada data lain yang mungkin ada di DB test.
//
// Kode akun yang dipakai konsisten di seluruh file ini: 12101000 (Kas - IDR),
// supaya afterEach bisa reset dengan aman tanpa menyentuh akun lain.
describe('OpeningBalance cash accounts + pengaruhnya ke Neraca & Cashflow (integration)', () => {
  const openingBalanceItemsService = new OpeningBalanceItemsService(testPrisma as any);
  const accountingService = new AccountingService(testPrisma as any, openingBalanceItemsService);
  const openingBalanceService = new OpeningBalanceService(testPrisma as any, accountingService, testAuditLogService);
  const reportsService = new ReportsService(
    testPrisma as any,
    openingBalanceService,
    openingBalanceItemsService,
    accountingService,
  );

  const TEST_CODE = '12101000';

  beforeAll(async () => {
    await ensureChartOfAccountsSeeded();
  });

  afterEach(async () => {
    // reset ke 0 (hapus jurnal saldo awal) supaya tidak bocor ke test lain
    await accountingService.journalOpeningBalanceCash(TEST_CODE, 0, new Date('2020-01-01'));
  });

  it('default: getCashAccounts() mengembalikan 0 untuk akun yang belum diset', async () => {
    const accounts = await openingBalanceService.getCashAccounts();
    const kasIdr = accounts.find((a) => a.code === TEST_CODE);
    expect(kasIdr?.amount).toBe(0);
  });

  it('setCashAccounts() menyimpan jurnal GL & bisa dibaca ulang lewat getCashAccounts()', async () => {
    await openingBalanceService.setCashAccounts({
      asOfDate: '2026-01-01',
      accounts: [{ code: TEST_CODE, amount: 10000000 }],
    });

    const accounts = await openingBalanceService.getCashAccounts();
    const kasIdr = accounts.find((a) => a.code === TEST_CODE);
    expect(kasIdr?.amount).toBe(10000000);

    // Pastikan benar-benar ada JournalEntry (refType OPENING_BALANCE), bukan
    // cuma angka tempelan.
    const bankAccount = await testPrisma.chartOfAccount.findUnique({ where: { code: TEST_CODE } });
    const journal = await accountingService.findJournalByRef('OPENING_BALANCE', bankAccount!.id);
    expect(journal).not.toBeNull();
    expect(Number(journal!.lines[0].amount)).toBe(10000000);
  });

  it('setCashAccounts() idempotent — set ulang MENGGANTI, bukan menumpuk', async () => {
    await openingBalanceService.setCashAccounts({
      asOfDate: '2026-01-01',
      accounts: [{ code: TEST_CODE, amount: 3000000 }],
    });
    await openingBalanceService.setCashAccounts({
      asOfDate: '2026-02-01',
      accounts: [{ code: TEST_CODE, amount: 4500000 }],
    });

    const accounts = await openingBalanceService.getCashAccounts();
    const kasIdr = accounts.find((a) => a.code === TEST_CODE);
    expect(kasIdr?.amount).toBe(4500000);
  });

  it('amount 0 menghapus jurnal saldo awal yang sudah ada', async () => {
    await openingBalanceService.setCashAccounts({
      asOfDate: '2026-01-01',
      accounts: [{ code: TEST_CODE, amount: 2000000 }],
    });
    await openingBalanceService.setCashAccounts({
      asOfDate: '2026-01-01',
      accounts: [{ code: TEST_CODE, amount: 0 }],
    });

    const accounts = await openingBalanceService.getCashAccounts();
    const kasIdr = accounts.find((a) => a.code === TEST_CODE);
    expect(kasIdr?.amount).toBe(0);
  });

  it('Neraca (Balance Sheet) menambahkan Kas & Bank saldo awal lewat GL, bukan menimpa', async () => {
    const before = await reportsService.getBalanceSheet(new Date('2027-01-01'));

    await accountingService.journalOpeningBalanceCash(TEST_CODE, 1000000, new Date('2020-01-01'));
    const after = await reportsService.getBalanceSheet(new Date('2027-01-01'));

    expect(after.assets.cash - before.assets.cash).toBe(1000000);
    // Ekuitas = plug (Aset - Liabilitas), jadi ikut naik sesuai kas yang bertambah
    expect(after.equity.total - before.equity.total).toBe(1000000);
  });

  it('Neraca dengan asOfDate SEBELUM tanggal jurnal saldo awal TIDAK ikut menghitungnya', async () => {
    await accountingService.journalOpeningBalanceCash(TEST_CODE, 5000000, new Date('2026-06-01'));

    const reportBeforeEffectiveDate = await reportsService.getBalanceSheet(new Date('2026-01-01'));
    const reportAfterEffectiveDate = await reportsService.getBalanceSheet(new Date('2026-12-31'));

    expect(reportAfterEffectiveDate.assets.cash - reportBeforeEffectiveDate.assets.cash).toBe(5000000);
  });

  it('Cashflow summary memasukkan saldo kas awal ke currentBalance', async () => {
    const before = await accountingService.getCashflowSummary();

    await accountingService.journalOpeningBalanceCash(TEST_CODE, 7500000, new Date('2020-01-01'));
    const after = await accountingService.getCashflowSummary();

    expect(after.currentBalance - before.currentBalance).toBe(7500000);
    expect(after.openingCash - before.openingCash).toBe(7500000);
  });
});
