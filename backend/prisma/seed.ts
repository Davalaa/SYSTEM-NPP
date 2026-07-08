import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// Daftar modul yang dikontrol lewat matrix permission per role.
// Dipakai juga oleh PermissionsGuard (lihat modules/auth/guards/permissions.guard.ts).
export const MODULE_KEYS = [
  'dashboard',
  'customers',
  'vendors',
  'product-categories',
  'products',
  'warehouses',
  'inventory',
  'approvals',
  'quotations',
  'sales-orders',
  'purchase-orders',
  'invoices',
  'payments',
  'vendor-bills',
  'vendor-payments',
  'vendor-pricelists',
  'users',
  'reports',
  'accounting', // termasuk sub-route cashflow (satu controller yang sama)
  'payroll',
  'manual-expenses',
  'company-settings',
] as const;

const allTrue = () =>
  Object.fromEntries(MODULE_KEYS.map((k) => [k, true]));

const only = (...keys: (typeof MODULE_KEYS)[number][]) =>
  Object.fromEntries(MODULE_KEYS.map((k) => [k, keys.includes(k)]));

const ROLES = [
  {
    name: 'SUPERADMIN',
    description: 'Akses penuh ke seluruh sistem',
    permissions: allTrue(),
  },
  {
    name: 'ADMIN',
    description: 'Administrasi data master dan user',
    permissions: only(
      'dashboard',
      'customers',
      'vendors',
      'product-categories',
      'products',
      'warehouses',
      'users',
      'company-settings',
      'approvals',
      'reports',
      'inventory',
      'vendor-pricelists',
    ),
  },
  {
    name: 'SALES',
    description: 'Quotation, sales order, customer',
    permissions: only(
      'dashboard',
      'customers',
      'products',
      'quotations',
      'sales-orders',
      'invoices',
      'payments',
      'reports',
    ),
  },
  {
    name: 'PURCHASING',
    description: 'Purchase order, vendor',
    permissions: only(
      'dashboard',
      'vendors',
      'products',
      'inventory',
      'purchase-orders',
      'vendor-bills',
      'vendor-payments',
      'vendor-pricelists',
      'reports',
    ),
  },
  {
    name: 'FINANCE',
    description: 'Invoice, pembayaran, accounting',
    permissions: only(
      'dashboard',
      'invoices',
      'payments',
      'vendor-bills',
      'vendor-payments',
      'accounting',
      'payroll',
      'manual-expenses',
      'reports',
    ),
  },
  {
    name: 'WAREHOUSE',
    description: 'Gudang dan pergerakan stok',
    permissions: only('dashboard', 'inventory', 'warehouses', 'products'),
  },
  {
    name: 'DIREKTUR',
    description: 'Dashboard, approval, laporan',
    permissions: only('dashboard', 'approvals', 'reports', 'accounting'),
  },
];

async function main() {
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description, permissions: role.permissions },
      create: role,
    });
  }

  const superadminRole = await prisma.role.findUnique({
    where: { name: 'SUPERADMIN' },
  });

  const hashedPassword = await bcrypt.hash('Admin#1234', 10);

  await prisma.user.upsert({
    where: { email: 'superadmin@npp.co.id' },
    update: {},
    create: {
      name: 'Super Admin',
      email: 'superadmin@npp.co.id',
      password: hashedPassword,
      roleId: superadminRole!.id,
    },
  });

  console.log('Seed selesai. Login: superadmin@npp.co.id / Admin#1234');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });