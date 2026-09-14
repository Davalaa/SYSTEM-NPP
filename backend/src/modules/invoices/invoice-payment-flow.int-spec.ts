import { SalesOrdersService } from '../sales-orders/sales-orders.service';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from '../payments/payments.service';
import { stockIn } from '../inventory/stock.helper';
import {
  testPrisma,
  testAccountingService,
  testAuditLogService,
  ensureChartOfAccountsSeeded,
  createTestProduct,
  createTestCustomer,
  createTestWarehouse,
  createTestUser,
  cleanupTestData,
} from '../../../test/integration/db';

// Test alur penuh: SO -> confirm -> Invoice (stok keluar) -> Payment
// (parsial/lunas) -> cancel (stok balik). Pakai AccountingService &
// PrismaClient SUNGGUHAN (bukan mock) supaya jurnal otomatis & query nyata
// ikut teruji, bukan cuma logic yang di-isolasi.
describe('Invoice creation & payment status flow (integration)', () => {
  const salesOrdersService = new SalesOrdersService(testPrisma as any);
  const paymentsService = new PaymentsService(testPrisma as any, testAccountingService as any);
  const invoicesService = new InvoicesService(
    testPrisma as any,
    testAccountingService as any,
    paymentsService,
    testAuditLogService,
  );

  let productId: string;
  let customerId: string;
  let warehouseId: string;
  let userId: string;
  let roleId: string;

  beforeAll(async () => {
    await ensureChartOfAccountsSeeded();
  });

  beforeEach(async () => {
    const product = await createTestProduct({ purchasePrice: 8000 });
    const customer = await createTestCustomer();
    const warehouse = await createTestWarehouse();
    const user = await createTestUser();
    productId = product.id;
    customerId = customer.id;
    warehouseId = warehouse.id;
    userId = user.id;
    roleId = user.roleId;

    // Stok awal 100 unit supaya SO confirm & invoice stockOut bisa lolos.
    await stockIn(testPrisma, {
      productId,
      warehouseId,
      quantity: 100,
      batchNumber: 'B1',
      price: 8000,
    });
  });

  afterEach(async () => {
    const invoices = await testPrisma.invoice.findMany({
      where: { customerId },
      select: { id: true },
    });
    const invoiceIds = invoices.map((i) => i.id);
    const payments = invoiceIds.length
      ? await testPrisma.payment.findMany({
          where: { invoiceId: { in: invoiceIds } },
          select: { id: true },
        })
      : [];
    const paymentIds = payments.map((p) => p.id);

    // Jurnal otomatis (refId = invoiceId/paymentId) dihapus duluan — FK
    // JournalEntryLine -> JournalEntry cascade otomatis.
    await testPrisma.journalEntry.deleteMany({
      where: { refId: { in: [...invoiceIds, ...paymentIds, '__none__'] } },
    });
    if (paymentIds.length) {
      await testPrisma.payment.deleteMany({ where: { id: { in: paymentIds } } });
    }
    if (invoiceIds.length) {
      await testPrisma.invoice.deleteMany({ where: { id: { in: invoiceIds } } });
    }
    await testPrisma.salesOrder.deleteMany({ where: { customerId } });
    await cleanupTestData({
      productIds: [productId],
      customerIds: [customerId],
      warehouseIds: [warehouseId],
    });
    await testPrisma.user.deleteMany({ where: { id: userId } });
    await testPrisma.role.deleteMany({ where: { id: roleId } });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  async function createConfirmedInvoice(qty = 10, price = 15000) {
    const so = await salesOrdersService.create(
      { customerId, items: [{ productId, quantity: qty, price }] } as any,
      userId,
    );
    await salesOrdersService.confirm(so.id, warehouseId, userId);
    const result = await invoicesService.createFromSalesOrder(
      so.id,
      {} as any,
      userId,
    );
    return result.invoice;
  }

  it('invoice grandTotal = SO.grandTotal + shippingCost, status awal UNPAID, dan stok berkurang', async () => {
    const balanceBefore = await testPrisma.stockBalance.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
    });

    const so = await salesOrdersService.create(
      { customerId, items: [{ productId, quantity: 10, price: 15000 }] } as any,
      userId,
    );
    await salesOrdersService.confirm(so.id, warehouseId, userId);
    const { invoice } = await invoicesService.createFromSalesOrder(
      so.id,
      { shippingCost: 5000 } as any,
      userId,
    );

    expect(invoice.status).toBe('UNPAID');
    expect(Number(invoice.grandTotal)).toBe(Number(so.grandTotal) + 5000);

    const balanceAfter = await testPrisma.stockBalance.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
    });
    expect(balanceAfter!.quantity).toBe(balanceBefore!.quantity - 10);
  });

  it('menolak buat invoice dari SO yang belum CONFIRMED', async () => {
    const so = await salesOrdersService.create(
      { customerId, items: [{ productId, quantity: 10, price: 15000 }] } as any,
      userId,
    );
    // belum di-confirm
    await expect(
      invoicesService.createFromSalesOrder(so.id, {} as any, userId),
    ).rejects.toThrow();
  });

  it('menolak buat invoice dobel untuk SO yang sama', async () => {
    const so = await salesOrdersService.create(
      { customerId, items: [{ productId, quantity: 5, price: 15000 }] } as any,
      userId,
    );
    await salesOrdersService.confirm(so.id, warehouseId, userId);
    await invoicesService.createFromSalesOrder(so.id, {} as any, userId);

    await expect(
      invoicesService.createFromSalesOrder(so.id, {} as any, userId),
    ).rejects.toThrow();
  });

  it('bayar sebagian -> status PARTIAL, bayar sisanya -> status PAID + paidAt terisi', async () => {
    const invoice = await createConfirmedInvoice(10, 10000); // grandTotal 100.000
    const grandTotal = Number(invoice.grandTotal);

    const half = await paymentsService.createFromInvoice(
      invoice.id,
      { amount: grandTotal / 2 } as any,
      userId,
    );
    expect(half.invoice.status).toBe('PARTIAL');
    expect(half.invoice.paidAt).toBeNull();

    const rest = await paymentsService.createFromInvoice(
      invoice.id,
      { amount: grandTotal / 2 } as any,
      userId,
    );
    expect(rest.invoice.status).toBe('PAID');
    expect(rest.invoice.paidAt).not.toBeNull();
  });

  it('bayar penuh langsung (tanpa isi amount) -> lunas sekali bayar', async () => {
    const invoice = await createConfirmedInvoice(4, 25000); // grandTotal 100.000

    const result = await paymentsService.createFromInvoice(
      invoice.id,
      {} as any, // amount tidak diisi -> default ke sisa tagihan (outstanding)
      userId,
    );
    expect(result.invoice.status).toBe('PAID');
    expect(Number(result.payment.amount)).toBe(Number(invoice.grandTotal));
  });

  it('menolak pembayaran yang melebihi sisa tagihan', async () => {
    const invoice = await createConfirmedInvoice(10, 10000);
    const grandTotal = Number(invoice.grandTotal);

    await expect(
      paymentsService.createFromInvoice(
        invoice.id,
        { amount: grandTotal + 1 } as any,
        userId,
      ),
    ).rejects.toThrow();
  });

  it('menolak pembayaran baru untuk invoice yang sudah lunas', async () => {
    const invoice = await createConfirmedInvoice(2, 10000);
    await paymentsService.createFromInvoice(invoice.id, {} as any, userId);

    await expect(
      paymentsService.createFromInvoice(invoice.id, { amount: 1 } as any, userId),
    ).rejects.toThrow();
  });

  it('cancel invoice UNPAID mengembalikan stok yang sudah keluar', async () => {
    const balanceBefore = await testPrisma.stockBalance.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
    });

    const invoice = await createConfirmedInvoice(15, 10000);

    const afterInvoice = await testPrisma.stockBalance.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
    });
    expect(afterInvoice!.quantity).toBe(balanceBefore!.quantity - 15);

    const cancelled = await invoicesService.cancel(invoice.id);
    expect(cancelled.invoice.status).toBe('CANCELLED');

    const afterCancel = await testPrisma.stockBalance.findUnique({
      where: { productId_warehouseId: { productId, warehouseId } },
    });
    expect(afterCancel!.quantity).toBe(balanceBefore!.quantity); // stok balik utuh
  });

  it('cancel ditolak kalau invoice sudah PARTIAL/PAID', async () => {
    const invoice = await createConfirmedInvoice(6, 10000);
    await paymentsService.createFromInvoice(
      invoice.id,
      { amount: 1000 } as any,
      userId,
    ); // jadi PARTIAL

    await expect(invoicesService.cancel(invoice.id)).rejects.toThrow();
  });

  it('closeWithAdjustment: kurang bayar -> status CLOSED_WITH_ADJUSTMENT + jurnal selisih ke Beban', async () => {
    const invoice = await createConfirmedInvoice(1, 10000); // grandTotal 10.000
    await paymentsService.createFromInvoice(
      invoice.id,
      { amount: 9995 } as any, // kurang 5 (mis. potongan admin bank)
      userId,
    );

    const result = await invoicesService.closeWithAdjustment(
      invoice.id,
      { adjustmentNote: 'Test: selisih dipotong biaya admin transfer' } as any,
      userId,
    );

    expect(result.invoice.status).toBe('CLOSED_WITH_ADJUSTMENT');
    expect(result.invoice.adjustmentNote).toBe(
      'Test: selisih dipotong biaya admin transfer',
    );
    expect(result.invoice.closedByUserId).toBe(userId);

    const journal = await testPrisma.journalEntry.findFirst({
      where: { refId: invoice.id, refType: 'MANUAL' },
      include: { lines: { include: { debitAccount: true, creditAccount: true } } },
    });
    expect(journal).not.toBeNull();
    expect(Number(journal!.lines[0].amount)).toBe(5);
    expect(journal!.lines[0].debitAccount.code).toBe('80300000'); // Selisih Pembayaran (Beban)
    expect(journal!.lines[0].creditAccount.code).toBe('13010000'); // Piutang Pelanggan
  });

  it('closeWithAdjustment ditolak kalau invoice sudah lunas penuh (tidak ada selisih)', async () => {
    const invoice = await createConfirmedInvoice(2, 10000);
    await paymentsService.createFromInvoice(invoice.id, {} as any, userId); // lunas penuh

    await expect(
      invoicesService.closeWithAdjustment(
        invoice.id,
        { adjustmentNote: 'Test' } as any,
        userId,
      ),
    ).rejects.toThrow();
  });
});
