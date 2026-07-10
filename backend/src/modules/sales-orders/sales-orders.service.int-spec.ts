import { SalesOrdersService } from './sales-orders.service';
import {
  testPrisma,
  createTestProduct,
  createTestCustomer,
  createTestUser,
  cleanupTestData,
} from '../../../test/integration/db';

describe('SalesOrdersService (integration)', () => {
  const service = new SalesOrdersService(testPrisma as any);

  let productId: string;
  let customerId: string;
  let userId: string;
  let roleId: string;

  beforeEach(async () => {
    const product = await createTestProduct();
    const customer = await createTestCustomer();
    const user = await createTestUser();
    productId = product.id;
    customerId = customer.id;
    userId = user.id;
    roleId = user.roleId;
  });

  afterEach(async () => {
    await testPrisma.salesOrderItem.deleteMany({ where: { productId } });
    await testPrisma.salesOrder.deleteMany({ where: { customerId } });
    await cleanupTestData({ productIds: [productId], customerIds: [customerId] });
    await testPrisma.user.deleteMany({ where: { id: userId } });
    await testPrisma.role.deleteMany({ where: { id: roleId } });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('lineTotal = qty*harga*(1-disc%), taxAmount = lineTotal*taxRate%, grandTotal = subtotal - diskon header + total PPN item', async () => {
    const so = await service.create(
      {
        customerId,
        discount: 5000,
        items: [
          // 20*10000*(1-5%) = 190.000; tax 11% = 20.900
          { productId, quantity: 20, price: 10000, discount: 5, taxRate: 11 },
        ],
      } as any,
      userId,
    );

    const lineTotal = 20 * 10000 * (1 - 5 / 100);
    const taxAmount = lineTotal * (11 / 100);

    expect(Number(so.items[0].total)).toBe(lineTotal);
    expect(Number(so.items[0].taxAmount)).toBeCloseTo(taxAmount, 5);
    expect(Number(so.subtotal)).toBe(lineTotal);
    expect(Number(so.tax)).toBeCloseTo(taxAmount, 5);
    expect(Number(so.grandTotal)).toBeCloseTo(lineTotal - 5000 + taxAmount, 5);
  });

  it('status awal SO adalah DRAFT', async () => {
    const so = await service.create(
      { customerId, items: [{ productId, quantity: 1, price: 10000 }] } as any,
      userId,
    );
    expect(so.status).toBe('DRAFT');
  });

  it('menolak kalau customer tidak ditemukan', async () => {
    await expect(
      service.create(
        {
          customerId: 'customer-yang-tidak-ada',
          items: [{ productId, quantity: 1, price: 10000 }],
        } as any,
        userId,
      ),
    ).rejects.toThrow();
  });
});
