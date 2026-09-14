import { OpeningBalanceItemsService } from './opening-balance-items.service';
import { OpeningBalanceService } from '../opening-balance/opening-balance.service';
import { ReportsService } from '../reports/reports.service';
import { AccountingService } from '../accounting/accounting.service';
import {
  testPrisma,
  testAuditLogService,
  createTestCustomer,
  createTestVendor,
  cleanupTestData,
} from '../../../test/integration/db';

// Test end-to-end: sub-ledger Saldo Awal per item (piutang/hutang) ->
// pengaruhnya ke Neraca, Cashflow, AR/AP Aging, dan Lap. Pemasukan/Pengeluaran.
// Pakai pendekatan DELTA supaya tidak bergantung pada data lain di DB test.
describe('OpeningBalanceItem sub-ledger (integration)', () => {
  const openingBalanceItemsService = new OpeningBalanceItemsService(testPrisma as any);
  const accountingService = new AccountingService(
    testPrisma as any,
    openingBalanceItemsService,
  );
  const openingBalanceService = new OpeningBalanceService(
    testPrisma as any,
    accountingService,
    testAuditLogService,
  );
  const reportsService = new ReportsService(
    testPrisma as any,
    openingBalanceService,
    openingBalanceItemsService,
    accountingService,
  );

  let customer: Awaited<ReturnType<typeof createTestCustomer>>;
  let vendor: Awaited<ReturnType<typeof createTestVendor>>;

  beforeAll(async () => {
    customer = await createTestCustomer();
    vendor = await createTestVendor();
  });

  afterAll(async () => {
    await cleanupTestData({ customerIds: [customer.id], vendorIds: [vendor.id] });
    await testPrisma.$disconnect();
  });

  afterEach(async () => {
    await testPrisma.openingBalanceSettlement.deleteMany({
      where: { item: { OR: [{ customerId: customer.id }, { vendorId: vendor.id }] } },
    });
    await testPrisma.openingBalanceItem.deleteMany({
      where: { OR: [{ customerId: customer.id }, { vendorId: vendor.id }] },
    });
  });

  it('create() menolak RECEIVABLE tanpa customerId dan PAYABLE tanpa vendorId', async () => {
    await expect(
      openingBalanceItemsService.create({
        type: 'RECEIVABLE',
        description: 'x',
        amount: 1000,
      } as any),
    ).rejects.toThrow('Piutang awal wajib pilih pelanggan');

    await expect(
      openingBalanceItemsService.create({
        type: 'PAYABLE',
        description: 'x',
        amount: 1000,
      } as any),
    ).rejects.toThrow('Hutang awal wajib pilih vendor');
  });

  it('create() lalu findOne() menghitung remaining = amount saat belum ada settlement', async () => {
    const item = await openingBalanceItemsService.create({
      type: 'RECEIVABLE',
      customerId: customer.id,
      description: 'Faktur lama',
      amount: 1000000,
    } as any);

    const found = await openingBalanceItemsService.findOne(item.id);
    expect(found.remaining).toBe(1000000);
    expect(found.settledAmount).toBe(0);
  });

  it('createSettlement() parsial mengurangi remaining, menolak amount > remaining', async () => {
    const item = await openingBalanceItemsService.create({
      type: 'PAYABLE',
      vendorId: vendor.id,
      description: 'Utang lama',
      amount: 500000,
    } as any);

    const result = await openingBalanceItemsService.createSettlement(
      item.id,
      { amount: 200000 } as any,
      null as any,
    );
    expect(result.item.remaining).toBe(300000);

    await expect(
      openingBalanceItemsService.createSettlement(item.id, { amount: 999999999 } as any, null as any),
    ).rejects.toThrow(/melebihi sisa/);
  });

  it('createSettlement() tanpa amount melunasi penuh sisa', async () => {
    const item = await openingBalanceItemsService.create({
      type: 'RECEIVABLE',
      customerId: customer.id,
      description: 'Faktur lama 2',
      amount: 750000,
    } as any);

    const result = await openingBalanceItemsService.createSettlement(item.id, {} as any, null as any);
    expect(result.item.remaining).toBe(0);

    await expect(
      openingBalanceItemsService.createSettlement(item.id, { amount: 1 } as any, null as any),
    ).rejects.toThrow('Item ini sudah lunas');
  });

  it('remove() menolak hapus item yang sudah punya settlement', async () => {
    const item = await openingBalanceItemsService.create({
      type: 'PAYABLE',
      vendorId: vendor.id,
      description: 'Utang lama 2',
      amount: 100000,
    } as any);
    await openingBalanceItemsService.createSettlement(item.id, { amount: 10000 } as any, null as any);

    await expect(openingBalanceItemsService.remove(item.id)).rejects.toThrow(
      'sudah punya riwayat pelunasan',
    );
  });

  it('item RECEIVABLE terbuka menambah AR di Neraca; settlement menambah kas & mengurangi AR', async () => {
    const before = await reportsService.getBalanceSheet();

    const item = await openingBalanceItemsService.create({
      type: 'RECEIVABLE',
      customerId: customer.id,
      description: 'Faktur lama 3',
      amount: 1000000,
    } as any);

    const afterCreate = await reportsService.getBalanceSheet();
    expect(afterCreate.assets.accountsReceivable - before.assets.accountsReceivable).toBe(1000000);

    await openingBalanceItemsService.createSettlement(item.id, { amount: 400000 } as any, null as any);

    const afterSettle = await reportsService.getBalanceSheet();
    expect(afterSettle.assets.cash - afterCreate.assets.cash).toBe(400000);
    expect(afterSettle.assets.accountsReceivable - afterCreate.assets.accountsReceivable).toBe(-400000);
  });

  it('item PAYABLE terbuka menambah AP di Neraca; settlement mengurangi kas & AP', async () => {
    const before = await reportsService.getBalanceSheet();

    const item = await openingBalanceItemsService.create({
      type: 'PAYABLE',
      vendorId: vendor.id,
      description: 'Utang lama 3',
      amount: 600000,
    } as any);

    const afterCreate = await reportsService.getBalanceSheet();
    expect(afterCreate.liabilities.accountsPayable - before.liabilities.accountsPayable).toBe(600000);

    await openingBalanceItemsService.createSettlement(item.id, { amount: 250000 } as any, null as any);

    const afterSettle = await reportsService.getBalanceSheet();
    expect(afterSettle.assets.cash - afterCreate.assets.cash).toBe(-250000);
    expect(afterSettle.liabilities.accountsPayable - afterCreate.liabilities.accountsPayable).toBe(-250000);
  });

  it('item RECEIVABLE terbuka muncul di AR Aging, hilang setelah lunas penuh', async () => {
    const item = await openingBalanceItemsService.create({
      type: 'RECEIVABLE',
      customerId: customer.id,
      description: 'Faktur lama aging',
      amount: 300000,
    } as any);

    const agingOpen = await reportsService.getArAging();
    expect(agingOpen.details.some((d: any) => d.invoiceId === item.id)).toBe(true);

    await openingBalanceItemsService.createSettlement(item.id, {} as any, null as any);

    const agingClosed = await reportsService.getArAging();
    expect(agingClosed.details.some((d: any) => d.invoiceId === item.id)).toBe(false);
  });

  it('item PAYABLE terbuka muncul di AP Aging, hilang setelah lunas penuh', async () => {
    const item = await openingBalanceItemsService.create({
      type: 'PAYABLE',
      vendorId: vendor.id,
      description: 'Utang lama aging',
      amount: 200000,
    } as any);

    const agingOpen = await reportsService.getApAging();
    expect(agingOpen.details.some((d: any) => d.vendorBillId === item.id)).toBe(true);

    await openingBalanceItemsService.createSettlement(item.id, {} as any, null as any);

    const agingClosed = await reportsService.getApAging();
    expect(agingClosed.details.some((d: any) => d.vendorBillId === item.id)).toBe(false);
  });

  it('settlement RECEIVABLE menambah totalIn Cashflow', async () => {
    const item = await openingBalanceItemsService.create({
      type: 'RECEIVABLE',
      customerId: customer.id,
      description: 'Faktur lama cashflow',
      amount: 150000,
    } as any);

    const before = await accountingService.getCashflowSummary();
    await openingBalanceItemsService.createSettlement(item.id, {} as any, null as any);
    const after = await accountingService.getCashflowSummary();

    expect(after.currentBalance - before.currentBalance).toBe(150000);
  });

  it('settlement PAYABLE mengurangi currentBalance Cashflow', async () => {
    const item = await openingBalanceItemsService.create({
      type: 'PAYABLE',
      vendorId: vendor.id,
      description: 'Utang lama cashflow',
      amount: 120000,
    } as any);

    const before = await accountingService.getCashflowSummary();
    await openingBalanceItemsService.createSettlement(item.id, {} as any, null as any);
    const after = await accountingService.getCashflowSummary();

    expect(after.currentBalance - before.currentBalance).toBe(-120000);
  });
});
