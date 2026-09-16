import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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
];

async function main() {
  console.log('Menonaktifkan FK checks...');
  await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');

  try {
    for (const table of TABLES_TO_WIPE) {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE \`${table}\``);
      console.log(`  - ${table} dikosongkan`);
    }
  } finally {
    await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
  }

  console.log('Data transaksi berhasil dihapus! Data master aman.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
