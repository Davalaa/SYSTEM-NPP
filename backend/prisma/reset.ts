import { PrismaClient } from '@prisma/client';
import * as readline from 'readline';

const prisma = new PrismaClient();

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer); }));
}

// Dua lapis pengaman sebelum TRUNCATE seluruh tabel transaksi:
// 1. Tolak mentah-mentah kalau NODE_ENV=production.
// 2. Wajib ketik ulang nama database yang BENERAN terkoneksi (bukan cuma
//    baca dari .env — kalau .env salah tunjuk ke DB lain, ini tetap
//    ketauan) — supaya gak ada yang kepencet run script ini tanpa sadar
//    itu nunjuk ke database yang salah/production.
async function confirmDestructive() {
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'BLOKIR: db:reset tidak boleh dijalankan saat NODE_ENV=production. ' +
        'Script ini men-TRUNCATE semua tabel transaksi tanpa bisa dikembalikan.',
    );
    process.exit(1);
  }

  const [{ dbName }] = await prisma.$queryRawUnsafe<{ dbName: string }[]>(
    'SELECT DATABASE() as dbName',
  );

  console.log(`\n⚠️  Ini akan MENGHAPUS PERMANEN semua data transaksi di database "${dbName}".`);
  const answer = await ask(`Ketik nama database ("${dbName}") untuk konfirmasi: `);
  if (answer.trim() !== dbName) {
    console.error('Konfirmasi tidak cocok — dibatalkan, tidak ada yang dihapus.');
    process.exit(1);
  }
}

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
  await confirmDestructive();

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
