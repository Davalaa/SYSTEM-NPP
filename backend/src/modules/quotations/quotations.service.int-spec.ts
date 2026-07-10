import { QuotationsService } from './quotations.service';
import {
  testPrisma,
  createTestProduct,
  createTestCustomer,
  createTestUser,
  cleanupTestData,
} from '../../../test/integration/db';

describe('QuotationsService (integration)', () => {
  const service = new QuotationsService(testPrisma as any, {} as any);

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
    await testPrisma.quotationItem.deleteMany({ where: { productId } });
    await testPrisma.quotation.deleteMany({ where: { customerId } });
    await cleanupTestData({ productIds: [productId], customerIds: [customerId] });
    await testPrisma.user.deleteMany({ where: { id: userId } });
    await testPrisma.role.deleteMany({ where: { id: roleId } });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('menghitung PPN per item DAN PPN global sekaligus dengan benar (tidak dobel/hilang salah satu)', async () => {
    const quotation = await service.create(
      {
        customerId,
        discount: 10000, // diskon header nominal
        tax: 11, // PPN header dalam PERSEN, dikenakan ke (subtotal - diskon)
        items: [
          // lineTotal = 10*10000*(1-10%) = 90.000; taxAmount item = 90.000*5% = 4.500
          { productId, quantity: 10, price: 10000, discount: 10, taxRate: 5 },
        ],
      } as any,
      userId,
    );

    const lineTotal = 10 * 10000 * (1 - 10 / 100); // 90.000
    const itemTax = lineTotal * (5 / 100); // 4.500
    const afterDiscount = lineTotal - 10000; // 80.000
    const globalTax = afterDiscount * (11 / 100); // 8.800
    const expectedGrandTotal = afterDiscount + itemTax + globalTax; // 93.300

    expect(Number(quotation.subtotal)).toBe(lineTotal);
    expect(Number(quotation.items[0].taxAmount)).toBe(itemTax);
    expect(Number(quotation.grandTotal)).toBeCloseTo(expectedGrandTotal, 5);
  });

  it('tanpa diskon/pajak sama sekali, grandTotal = subtotal apa adanya', async () => {
    const quotation = await service.create(
      {
        customerId,
        items: [{ productId, quantity: 3, price: 5000 }],
      } as any,
      userId,
    );

    expect(Number(quotation.subtotal)).toBe(15000);
    expect(Number(quotation.grandTotal)).toBe(15000);
  });

  it('menolak kalau item kosong', async () => {
    await expect(
      service.create({ customerId, items: [] } as any, userId),
    ).rejects.toThrow();
  });
});
