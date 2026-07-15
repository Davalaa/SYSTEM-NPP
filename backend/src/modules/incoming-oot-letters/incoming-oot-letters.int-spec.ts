import { IncomingOotLettersService } from './incoming-oot-letters.service';
import { SalesOrdersService } from '../sales-orders/sales-orders.service';
import {
  testPrisma,
  createTestProduct,
  createTestCustomer,
  createTestWarehouse,
  createTestUser,
  cleanupTestData,
} from '../../../test/integration/db';

describe('IncomingOotLettersService (integration)', () => {
  const service = new IncomingOotLettersService(testPrisma as any);
  const salesOrdersService = new SalesOrdersService(testPrisma as any);

  let productId: string;
  let customerId: string;
  let otherCustomerId: string;
  let warehouseId: string;
  let userId: string;
  let roleId: string;

  beforeEach(async () => {
    const product = await createTestProduct({ regulatoryClass: 'OOT' });
    const customer = await createTestCustomer();
    const otherCustomer = await createTestCustomer();
    const warehouse = await createTestWarehouse();
    const user = await createTestUser();
    productId = product.id;
    customerId = customer.id;
    otherCustomerId = otherCustomer.id;
    warehouseId = warehouse.id;
    userId = user.id;
    roleId = user.roleId;
  });

  afterEach(async () => {
    await testPrisma.incomingOotLetter.deleteMany({
      where: { customerId: { in: [customerId, otherCustomerId] } },
    });
    await testPrisma.salesOrderItem.deleteMany({ where: { productId } });
    await testPrisma.salesOrder.deleteMany({
      where: { customerId: { in: [customerId, otherCustomerId] } },
    });
    await cleanupTestData({
      productIds: [productId],
      customerIds: [customerId, otherCustomerId],
      warehouseIds: [warehouseId],
    });
    await testPrisma.user.deleteMany({ where: { id: userId } });
    await testPrisma.role.deleteMany({ where: { id: roleId } });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('create() menolak customerId yang tidak ada', async () => {
    await expect(
      service.create(
        { customerId: 'not-exist', letterNo: 'X/1', letterDate: '2026-01-01' } as any,
        userId,
      ),
    ).rejects.toThrow('Customer tidak ditemukan');
  });

  it('create() menolak salesOrderId yang bukan milik customer tsb', async () => {
    const salesOrder = await salesOrdersService.create(
      {
        customerId: otherCustomerId,
        warehouseId,
        items: [{ productId, quantity: 1, price: 10000 }],
      } as any,
      userId,
    );

    await expect(
      service.create(
        {
          customerId, // beda dari salesOrder.customerId (otherCustomerId)
          salesOrderId: salesOrder.id,
          letterNo: 'X/1',
          letterDate: '2026-01-01',
        } as any,
        userId,
      ),
    ).rejects.toThrow('Sales Order yang dipilih bukan milik customer ini');
  });

  it('create() dengan salesOrderId milik customer yang benar berhasil', async () => {
    const salesOrder = await salesOrdersService.create(
      {
        customerId,
        warehouseId,
        items: [{ productId, quantity: 1, price: 10000 }],
      } as any,
      userId,
    );

    const letter = await service.create(
      {
        customerId,
        salesOrderId: salesOrder.id,
        letterNo: 'SP/001/2026',
        letterDate: '2026-01-01',
      } as any,
      userId,
    );

    expect(letter.salesOrderId).toBe(salesOrder.id);
    expect(letter.customer.id).toBe(customerId);
  });

  it('findAll() memfilter dengan benar per customerId dan salesOrderId', async () => {
    const letterA = await service.create(
      { customerId, letterNo: 'A/1', letterDate: '2026-01-01' } as any,
      userId,
    );
    await service.create(
      { customerId: otherCustomerId, letterNo: 'B/1', letterDate: '2026-01-01' } as any,
      userId,
    );

    const forCustomer = await service.findAll(customerId);
    expect(forCustomer.map((l) => l.id)).toEqual([letterA.id]);

    const forOtherCustomer = await service.findAll(otherCustomerId);
    expect(forOtherCustomer.every((l) => l.customerId === otherCustomerId)).toBe(true);
    expect(forOtherCustomer.some((l) => l.id === letterA.id)).toBe(false);
  });

  it('letterNo TIDAK unik global — 2 customer berbeda boleh pakai nomor surat yang sama', async () => {
    const letterA = await service.create(
      { customerId, letterNo: 'SP/SAMA/2026', letterDate: '2026-01-01' } as any,
      userId,
    );
    const letterB = await service.create(
      { customerId: otherCustomerId, letterNo: 'SP/SAMA/2026', letterDate: '2026-01-02' } as any,
      userId,
    );

    expect(letterA.letterNo).toBe('SP/SAMA/2026');
    expect(letterB.letterNo).toBe('SP/SAMA/2026');
    expect(letterA.id).not.toBe(letterB.id);
  });
});
