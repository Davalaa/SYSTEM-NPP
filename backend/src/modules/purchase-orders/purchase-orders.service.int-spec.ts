import { PurchaseOrdersService } from './purchase-orders.service';
import {
  testPrisma,
  createTestProduct,
  createTestVendor,
  createTestUser,
  cleanupTestData,
} from '../../../test/integration/db';

describe('PurchaseOrdersService (integration)', () => {
  const service = new PurchaseOrdersService(testPrisma as any);

  let productId: string;
  let vendorId: string;
  let userId: string;
  let roleId: string;

  beforeEach(async () => {
    const product = await createTestProduct({ purchasePrice: 10000 });
    const vendor = await createTestVendor();
    const user = await createTestUser();
    productId = product.id;
    vendorId = vendor.id;
    userId = user.id;
    roleId = user.roleId;
  });

  afterEach(async () => {
    await testPrisma.purchaseOrderItem.deleteMany({ where: { productId } });
    await testPrisma.purchaseOrder.deleteMany({ where: { vendorId } });
    await cleanupTestData({ productIds: [productId], vendorIds: [vendorId] });
    await testPrisma.user.deleteMany({ where: { id: userId } });
    await testPrisma.role.deleteMany({ where: { id: roleId } });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('menghitung total per item = qty * harga * (1 - diskon%), tanpa PPN (PO tidak punya pajak per item)', async () => {
    const { purchaseOrder } = await service.create(
      {
        vendorId,
        items: [{ productId, quantity: 10, price: 10000, discount: 15 }],
      } as any,
      userId,
    );

    const expectedItemTotal = 10 * 10000 * (1 - 15 / 100); // 85.000
    expect(Number(purchaseOrder.items[0].total)).toBe(expectedItemTotal);
    expect(Number(purchaseOrder.subtotal)).toBe(expectedItemTotal);
    expect(Number(purchaseOrder.tax)).toBe(0);
  });

  it('grandTotal = subtotal - diskon header, dan menjumlah beberapa item dengan benar', async () => {
    const { purchaseOrder } = await service.create(
      {
        vendorId,
        discount: 5000,
        items: [
          { productId, quantity: 10, price: 10000, discount: 0 }, // 100.000
          { productId, quantity: 5, price: 20000, discount: 10 }, // 90.000
        ],
      } as any,
      userId,
    );

    const expectedSubtotal = 100000 + 90000;
    expect(Number(purchaseOrder.subtotal)).toBe(expectedSubtotal);
    expect(Number(purchaseOrder.grandTotal)).toBe(expectedSubtotal - 5000);
  });

  it('status awal PO adalah DRAFT, dan markAsOrdered mengubahnya jadi ORDERED', async () => {
    const { purchaseOrder } = await service.create(
      { vendorId, items: [{ productId, quantity: 1, price: 10000 }] } as any,
      userId,
    );
    expect(purchaseOrder.status).toBe('DRAFT');

    const ordered = await service.markAsOrdered(purchaseOrder.id);
    expect(ordered.status).toBe('ORDERED');
  });

  it('markAsOrdered ditolak kalau PO bukan berstatus DRAFT', async () => {
    const { purchaseOrder } = await service.create(
      { vendorId, items: [{ productId, quantity: 1, price: 10000 }] } as any,
      userId,
    );
    await service.markAsOrdered(purchaseOrder.id);

    await expect(service.markAsOrdered(purchaseOrder.id)).rejects.toThrow();
  });
});
