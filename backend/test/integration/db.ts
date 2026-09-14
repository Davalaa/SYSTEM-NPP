import { PrismaClient } from '@prisma/client';
import { AccountingService } from '../../src/modules/accounting/accounting.service';
import { OpeningBalanceService } from '../../src/modules/opening-balance/opening-balance.service';
import { OpeningBalanceItemsService } from '../../src/modules/opening-balance-items/opening-balance-items.service';
import { AuditLogService } from '../../src/modules/audit-log/audit-log.service';

// Satu PrismaClient dipakai bersama oleh semua integration test dalam satu
// proses jest (--runInBand), supaya tidak buka banyak koneksi MySQL.
export const testPrisma = new PrismaClient();

// AuditLogService "sungguhan" — beberapa service (Users, ManualExpenses,
// ManualIncome, FixedAssets, Invoices, VendorBills, OpeningBalance) butuh
// ini buat mencatat aksi berisiko tinggi (lihat AuditLog di schema.prisma).
export const testAuditLogService = new AuditLogService(testPrisma as any);

// AccountingService & OpeningBalanceService "sungguhan" (bukan mock) —
// dipakai test yang perlu memicu jurnal otomatis (Payment, VendorBill, dst)
// supaya alurnya benar-benar diuji ujung ke ujung, bukan cuma isolated unit.
// Urutan penting: OpeningBalanceService sekarang butuh AccountingService
// (untuk jurnal Saldo Awal Kas/Bank per akun), jadi AccountingService harus
// dikonstruksi duluan.
export const testOpeningBalanceItemsService = new OpeningBalanceItemsService(testPrisma as any);
export const testAccountingService = new AccountingService(
  testPrisma as any,
  testOpeningBalanceItemsService,
);
export const testOpeningBalanceService = new OpeningBalanceService(
  testPrisma as any,
  testAccountingService,
  testAuditLogService,
);

let coaSeeded = false;
// Chart of Account di-seed sekali per proses test (idempotent lewat
// skipDuplicates di dalam onModuleInit) — wajib dipanggil sebelum test apa
// pun yang lewat AccountingService (mis. bayar invoice, terima vendor bill).
export async function ensureChartOfAccountsSeeded() {
  if (coaSeeded) return;
  await testAccountingService.onModuleInit();
  coaSeeded = true;
}

let counter = 0;
// Kode unik per fixture supaya antar test file (dijalankan berurutan lewat
// --runInBand) tidak tabrakan pada kolom @unique (code, email, dst).
function uniqueSuffix(): string {
  counter += 1;
  return `${Date.now()}-${counter}`;
}

export async function createTestRole(overrides: { permissions?: Record<string, boolean> } = {}) {
  return testPrisma.role.create({
    data: {
      name: `test-role-${uniqueSuffix()}`,
      permissions: overrides.permissions ?? {},
    },
  });
}

export async function createTestUser(overrides: { roleId?: string } = {}) {
  const roleId = overrides.roleId ?? (await createTestRole()).id;
  return testPrisma.user.create({
    data: {
      name: `Test User ${uniqueSuffix()}`,
      email: `test-${uniqueSuffix()}@example.com`,
      password: 'hashed-password-not-real',
      roleId,
    },
  });
}

export async function createTestWarehouse() {
  const suffix = uniqueSuffix();
  return testPrisma.warehouse.create({
    data: {
      code: `WH-TEST-${suffix}`,
      name: `Test Warehouse ${suffix}`,
    },
  });
}

// Produk butuh minimal satu ProductUnitConversion isBase=true (factor 1,
// unitName = Product.unit) — tanpa ini, resolveBaseQuantity() (dipakai PO/SO
// create) akan menolak dengan "Satuan belum terdaftar".
export async function createTestProduct(overrides: {
  purchasePrice?: number;
  sellingPrice?: number;
  unit?: string;
  regulatoryClass?: 'REGULAR' | 'OOT' | 'PREKURSOR';
  activeSubstance?: string;
  dosageForm?: string;
  strength?: string;
} = {}) {
  const suffix = uniqueSuffix();
  const unit = overrides.unit ?? 'BOX';
  const product = await testPrisma.product.create({
    data: {
      code: `PRD-TEST-${suffix}`,
      name: `Test Product ${suffix}`,
      unit,
      purchasePrice: overrides.purchasePrice ?? 10000,
      sellingPrice: overrides.sellingPrice ?? 15000,
      minimumStock: 0,
      regulatoryClass: overrides.regulatoryClass ?? 'REGULAR',
      activeSubstance: overrides.activeSubstance,
      dosageForm: overrides.dosageForm,
      strength: overrides.strength,
    },
  });
  await testPrisma.productUnitConversion.create({
    data: {
      productId: product.id,
      unitName: unit,
      conversionFactor: 1,
      isBase: true,
    },
  });
  return product;
}

export async function createTestCustomer() {
  const suffix = uniqueSuffix();
  return testPrisma.customer.create({
    data: {
      code: `CUST-TEST-${suffix}`,
      name: `Test Customer ${suffix}`,
    },
  });
}

export async function createTestVendor() {
  const suffix = uniqueSuffix();
  return testPrisma.vendor.create({
    data: {
      code: `VEND-TEST-${suffix}`,
      name: `Test Vendor ${suffix}`,
    },
  });
}

// Hapus satu set fixture (dan semua data turunannya lewat onDelete: Cascade
// di StockBatch/StockBalance/StockMovement bila relevan) di akhir test
// suite. Urutan penting karena ada FK RESTRICT (mis. StockBatch -> Product).
export async function cleanupTestData(ids: {
  productIds?: string[];
  warehouseIds?: string[];
  customerIds?: string[];
  vendorIds?: string[];
  userIds?: string[];
  roleIds?: string[];
}) {
  if (ids.productIds?.length) {
    await testPrisma.stockMovement.deleteMany({ where: { productId: { in: ids.productIds } } });
    await testPrisma.stockBatch.deleteMany({ where: { productId: { in: ids.productIds } } });
    await testPrisma.stockBalance.deleteMany({ where: { productId: { in: ids.productIds } } });
    await testPrisma.product.deleteMany({ where: { id: { in: ids.productIds } } });
  }
  if (ids.warehouseIds?.length) {
    await testPrisma.warehouse.deleteMany({ where: { id: { in: ids.warehouseIds } } });
  }
  if (ids.customerIds?.length) {
    await testPrisma.customer.deleteMany({ where: { id: { in: ids.customerIds } } });
  }
  if (ids.vendorIds?.length) {
    await testPrisma.vendor.deleteMany({ where: { id: { in: ids.vendorIds } } });
  }
  if (ids.userIds?.length) {
    await testPrisma.user.deleteMany({ where: { id: { in: ids.userIds } } });
  }
  if (ids.roleIds?.length) {
    await testPrisma.role.deleteMany({ where: { id: { in: ids.roleIds } } });
  }
}
