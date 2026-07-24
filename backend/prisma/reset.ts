import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Tabel yang DIKOSONGKAN total (data testing/dummy: master data operasional +
// seluruh transaksi). SENGAJA TIDAK termasuk: roles, chart_of_accounts,
// company_settings — itu setup struktural perusahaan, bukan data testing,
// dan dipertahankan supaya tidak perlu diinput ulang dari nol.
const TABLES_TO_WIPE = [
  'approval_logs',
  'approval_requests',
  'journal_entry_lines',
  'journal_entries',
  'opening_balance_settlements',
  'opening_balance_items',
  'opening_balances',
  'payrolls',
  'manual_expenses',
  'manual_income',
  'fixed_assets',
  'vendor_pricelist_items',
  'vendor_pricelists',
  'vendor_payments',
  'vendor_bill_items',
  'vendor_bills',
  'payments',
  'invoice_items',
  'invoices',
  'incoming_oot_letters',
  'oot_order_items',
  'oot_orders',
  'purchase_order_items',
  'purchase_orders',
  'sales_order_items',
  'sales_orders',
  'quotation_items',
  'quotations',
  'stock_movements',
  'stock_batches',
  'stock_balances',
  'product_unit_conversions',
  'products',
  'product_categories',
  'warehouses',
  'vendors',
  'customers',
  'users',
];

async function main() {
  const existing = await prisma.$queryRawUnsafe<{ TABLE_NAME: string }[]>(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()',
  );
  const existingNames = new Set(existing.map((t) => t.TABLE_NAME));

  console.log('Menonaktifkan FK checks...');
  await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');

  try {
    for (const table of TABLES_TO_WIPE) {
      if (!existingNames.has(table)) {
        console.log(`  - ${table} dilewati (tabel belum ada di DB)`);
        continue;
      }
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE \`${table}\``);
      console.log(`  - ${table} dikosongkan`);
    }
  } finally {
    await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
  }

  console.log('Semua data testing berhasil dihapus. Roles, Chart of Accounts, dan Company Settings dipertahankan.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
