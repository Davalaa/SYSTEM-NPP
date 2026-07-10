import { BadRequestException } from '@nestjs/common';
import { stockIn, stockOut } from './stock.helper';
import {
  testPrisma,
  createTestProduct,
  createTestWarehouse,
  cleanupTestData,
} from '../../../test/integration/db';

describe('stock.helper (integration)', () => {
  let productId: string;
  let warehouseId: string;

  beforeEach(async () => {
    const product = await createTestProduct();
    const warehouse = await createTestWarehouse();
    productId = product.id;
    warehouseId = warehouse.id;
  });

  afterEach(async () => {
    await cleanupTestData({ productIds: [productId], warehouseIds: [warehouseId] });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  describe('stockIn', () => {
    it('membuat StockBatch baru dan menambah StockBalance agregat', async () => {
      await stockIn(testPrisma, {
        productId,
        warehouseId,
        quantity: 100,
        batchNumber: 'BATCH-A',
        expiryDate: new Date('2027-01-01'),
        price: 5000,
      });

      const batch = await testPrisma.stockBatch.findUnique({
        where: {
          productId_warehouseId_batchNumber: { productId, warehouseId, batchNumber: 'BATCH-A' },
        },
      });
      const balance = await testPrisma.stockBalance.findUnique({
        where: { productId_warehouseId: { productId, warehouseId } },
      });

      expect(batch?.quantity).toBe(100);
      expect(Number(batch?.price)).toBe(5000);
      expect(balance?.quantity).toBe(100);
    });

    it('stockIn dua kali dengan batchNumber sama MENAMBAH batch yang sama, bukan bikin duplikat', async () => {
      await stockIn(testPrisma, {
        productId,
        warehouseId,
        quantity: 50,
        batchNumber: 'BATCH-B',
        price: 1000,
      });
      await stockIn(testPrisma, {
        productId,
        warehouseId,
        quantity: 30,
        batchNumber: 'BATCH-B',
        price: 1000,
      });

      const batches = await testPrisma.stockBatch.findMany({
        where: { productId, warehouseId, batchNumber: 'BATCH-B' },
      });
      const balance = await testPrisma.stockBalance.findUnique({
        where: { productId_warehouseId: { productId, warehouseId } },
      });

      expect(batches).toHaveLength(1);
      expect(batches[0].quantity).toBe(80);
      expect(balance?.quantity).toBe(80);
    });

    it('mencatat StockMovement bertipe IN', async () => {
      const movement = await stockIn(testPrisma, {
        productId,
        warehouseId,
        quantity: 20,
        referenceNo: 'PO-TEST-1',
      });

      expect(movement.type).toBe('IN');
      expect(movement.quantity).toBe(20);
      expect(movement.referenceNo).toBe('PO-TEST-1');
    });
  });

  describe('stockOut', () => {
    it('menolak (BadRequestException) kalau stok agregat tidak cukup', async () => {
      await stockIn(testPrisma, { productId, warehouseId, quantity: 10, batchNumber: 'B1' });

      await expect(
        stockOut(testPrisma, { productId, warehouseId, quantity: 50 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('menolak kalau batch spesifik yang diminta tidak cukup, walau agregat cukup', async () => {
      await stockIn(testPrisma, { productId, warehouseId, quantity: 10, batchNumber: 'B1' });
      await stockIn(testPrisma, { productId, warehouseId, quantity: 100, batchNumber: 'B2' });

      // Agregat 110 cukup, tapi diminta 50 khusus dari B1 yang cuma isi 10.
      await expect(
        stockOut(testPrisma, {
          productId,
          warehouseId,
          quantity: 50,
          batchNumber: 'B1',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('stockOut dengan batchNumber spesifik cuma motong dari batch itu & HPP = qty * harga batch', async () => {
      await stockIn(testPrisma, { productId, warehouseId, quantity: 100, batchNumber: 'B1', price: 1000 });
      await stockIn(testPrisma, { productId, warehouseId, quantity: 100, batchNumber: 'B2', price: 2000 });

      const { totalCost } = await stockOut(testPrisma, {
        productId,
        warehouseId,
        quantity: 30,
        batchNumber: 'B1',
      });

      const b1 = await testPrisma.stockBatch.findUnique({
        where: { productId_warehouseId_batchNumber: { productId, warehouseId, batchNumber: 'B1' } },
      });
      const b2 = await testPrisma.stockBatch.findUnique({
        where: { productId_warehouseId_batchNumber: { productId, warehouseId, batchNumber: 'B2' } },
      });
      const balance = await testPrisma.stockBalance.findUnique({
        where: { productId_warehouseId: { productId, warehouseId } },
      });

      expect(totalCost).toBe(30 * 1000);
      expect(b1?.quantity).toBe(70);
      expect(b2?.quantity).toBe(100); // batch lain tidak tersentuh
      expect(balance?.quantity).toBe(170);
    });

    it('stockOut TANPA batchNumber motong FEFO (ED paling dekat duluan)', async () => {
      // ED lebih jauh, dimasukkan duluan — untuk memastikan urutan diambil
      // dari expiryDate, bukan dari urutan input/createdAt.
      await stockIn(testPrisma, {
        productId,
        warehouseId,
        quantity: 50,
        batchNumber: 'FAR',
        expiryDate: new Date('2028-01-01'),
        price: 1000,
      });
      await stockIn(testPrisma, {
        productId,
        warehouseId,
        quantity: 50,
        batchNumber: 'NEAR',
        expiryDate: new Date('2027-01-01'),
        price: 2000,
      });

      // Minta 70: harus habiskan NEAR (50, ED lebih dekat) dulu, sisa 20 dari FAR.
      const { totalCost } = await stockOut(testPrisma, {
        productId,
        warehouseId,
        quantity: 70,
      });

      const near = await testPrisma.stockBatch.findUnique({
        where: { productId_warehouseId_batchNumber: { productId, warehouseId, batchNumber: 'NEAR' } },
      });
      const far = await testPrisma.stockBatch.findUnique({
        where: { productId_warehouseId_batchNumber: { productId, warehouseId, batchNumber: 'FAR' } },
      });

      expect(near?.quantity).toBe(0); // batch ED terdekat habis duluan
      expect(far?.quantity).toBe(30); // sisa diambil dari batch ED lebih jauh
      expect(totalCost).toBe(50 * 2000 + 20 * 1000); // 50 dari NEAR + 20 dari FAR
    });

    it('stok tanpa data batch (legacy) tetap bisa dipotong dari agregat pakai fallbackUnitCost', async () => {
      // Simulasi stok lama: StockBalance ada isinya tapi tidak ada StockBatch
      // sama sekali (mis. dari sebelum fitur batch tracking ada).
      await testPrisma.stockBalance.create({
        data: { productId, warehouseId, quantity: 40 },
      });

      const { totalCost, movement } = await stockOut(testPrisma, {
        productId,
        warehouseId,
        quantity: 40,
        fallbackUnitCost: 750,
      });

      const balance = await testPrisma.stockBalance.findUnique({
        where: { productId_warehouseId: { productId, warehouseId } },
      });

      expect(balance?.quantity).toBe(0);
      expect(totalCost).toBe(40 * 750);
      expect(movement.type).toBe('OUT');
    });
  });
});
