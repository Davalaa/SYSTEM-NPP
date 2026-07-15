import { OotOrdersService } from './oot-orders.service';
import {
  testPrisma,
  createTestProduct,
  createTestVendor,
  createTestUser,
  cleanupTestData,
} from '../../../test/integration/db';

describe('OotOrdersService (integration)', () => {
  const service = new OotOrdersService(testPrisma as any);

  let productId: string;
  let vendorId: string;
  let userId: string;
  let roleId: string;

  beforeEach(async () => {
    const product = await createTestProduct({ regulatoryClass: 'OOT', activeSubstance: 'Zat X' });
    const vendor = await createTestVendor();
    const user = await createTestUser();
    productId = product.id;
    vendorId = vendor.id;
    userId = user.id;
    roleId = user.roleId;
  });

  afterEach(async () => {
    await testPrisma.ootOrderItem.deleteMany({ where: { productId } });
    await testPrisma.ootOrder.deleteMany({ where: { vendorId } });
    await cleanupTestData({ productIds: [productId], vendorIds: [vendorId] });
    await testPrisma.user.deleteMany({ where: { id: userId } });
    await testPrisma.role.deleteMany({ where: { id: roleId } });
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('nomor surat urut per docCode dan per tahun kalender, reset saat docCode beda', async () => {
    const first = await service.create(
      { vendorId, docCode: 'OOT-TEST', items: [{ namaObat: 'A', zatAktif: '', bentukSediaan: '', kekuatan: '', jumlah: 1 }] } as any,
      userId,
    );
    const second = await service.create(
      { vendorId, docCode: 'OOT-TEST', items: [{ namaObat: 'B', zatAktif: '', bentukSediaan: '', kekuatan: '', jumlah: 1 }] } as any,
      userId,
    );
    expect(first.letterNo).toMatch(/^OOT-TEST\/NPP\/001\//);
    expect(second.letterNo).toMatch(/^OOT-TEST\/NPP\/002\//);

    const otherDoc = await service.create(
      { vendorId, docCode: 'PREKURSOR-TEST', items: [{ namaObat: 'C', zatAktif: '', bentukSediaan: '', kekuatan: '', jumlah: 1 }] } as any,
      userId,
    );
    expect(otherDoc.letterNo).toMatch(/^PREKURSOR-TEST\/NPP\/001\//);
  });

  it('create() dengan productId menyimpan snapshot item, tetap terhubung ke Product', async () => {
    const order = await service.create(
      {
        vendorId,
        items: [
          {
            productId,
            namaObat: 'Obat A',
            zatAktif: 'Zat X',
            bentukSediaan: 'Tablet',
            kekuatan: '500mg',
            jumlah: 5,
          },
        ],
      } as any,
      userId,
    );

    expect(order.items[0].productId).toBe(productId);
    expect(order.items[0].product?.id).toBe(productId);
    expect(order.items[0].namaObat).toBe('Obat A');
  });

  it('create() tanpa productId tetap berhasil (item free-text)', async () => {
    const order = await service.create(
      {
        vendorId,
        items: [
          { namaObat: 'Obat Manual', zatAktif: 'Zat Y', bentukSediaan: 'Sirup', kekuatan: '100mg', jumlah: 2 },
        ],
      } as any,
      userId,
    );

    expect(order.items[0].productId).toBeNull();
    expect(order.items[0].namaObat).toBe('Obat Manual');
  });
});
