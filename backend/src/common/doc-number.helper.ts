/**
 * Utility untuk generate nomor dokumen NPP dengan format resmi:
 *   {nomor_urut_4digit}/{KODE_DOK}/{MMYY}
 *
 * Contoh:
 *   0169/JL/0726   ← Invoice bulan Juli 2026, urut ke-169
 *   0370/PB/0726   ← Purchase Order bulan Juli 2026, urut ke-370
 *
 * KODE_DOK:
 *   JL   = Invoice/Jual (penjualan)
 *   PB   = Pembelian (purchase order)
 *   VB   = Vendor Bill (tagihan vendor)
 *   SO   = Sales Order
 *   QB   = Quotation / Penawaran
 *
 * Kode bulan Indonesia (bulan di mana dokumen terbit):
 *   JAN FEB MAR APR MEI JUN JL AGT SEP OKT NOV DES
 */

// Kode bulan Indonesia (0-indexed, index 0 = Januari)
const BULAN_ID = [
  'JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN',
  'JL',  'AGT', 'SEP', 'OKT', 'NOV', 'DES',
];

/**
 * Format MMYY dari tanggal, misalnya Juli 2026 → "0726"
 */
function getMmYy(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  return `${mm}${yy}`;
}

/**
 * Kode bulan Indonesia dari tanggal, misalnya Juli → "JL"
 */
function getBulanKode(date: Date): string {
  return BULAN_ID[date.getMonth()];
}

// Whitelist tableName+fieldName yang boleh dipakai di query raw di bawah.
// `tableName`/`fieldName` DITEMPEL LANGSUNG ke string SQL (bukan lewat
// placeholder `?`) karena Prisma gak punya cara parameterize nama
// tabel/kolom — makanya keduanya WAJIB divalidasi ke daftar tetap ini
// dulu sebelum dipakai, supaya fungsi ini gak bisa disalahgunakan jadi SQL
// injection kalau suatu saat ada pemanggil baru yang (sengaja/tidak)
// mengoper nilai dari input user alih-alih literal hardcoded.
const ALLOWED_DOC_TABLES: Record<string, string> = {
  invoices: 'invoiceNo',
  purchase_orders: 'purchaseOrderNo',
  sales_orders: 'salesOrderNo',
  vendor_bills: 'vendorBillNo',
  quotations: 'quotationNo',
};

export interface DocNumberParams {
  /** Prisma client — WAJIB `tx` dari `$transaction`, bukan `this.prisma`.
   *  `SELECT ... FOR UPDATE` di bawah hanya efektif mengunci selama transaksi
   *  masih terbuka; dipakai di luar transaksi, lock-nya langsung lepas
   *  setelah statement selesai dan tidak mencegah apa-apa. */
  prisma: any;
  /** Kode dokumen, mis. 'JL', 'PB', 'VB', 'SO', 'QB' */
  docCode: string;
  /** Field nama kolom di tabel, mis. 'invoiceNo', 'purchaseOrderNo' */
  fieldName: string;
  /** Nama tabel SQL asli (sesuai `@@map` di schema.prisma), mis. 'invoices', 'purchase_orders' */
  tableName: string;
  /** Tanggal dokumen (default: sekarang) */
  date?: Date;
}

/**
 * Generate nomor dokumen NPP dengan format: {SEQ}/{KODE}/{MMYY}
 *
 * Nomor urut diambil dari NOMOR TERBESAR yang sudah ada di database
 * untuk bulan & kode yang sama, lalu ditambahkan 1.
 *
 * ⚠️  Kenapa TIDAK pakai COUNT:
 *   Jika ada dokumen yang dihapus (gap), count() akan menghasilkan nomor
 *   yang sudah pernah dipakai → P2002 unique constraint error.
 *   Contoh: ada 0001, 0002, 0004 → count=3 → seq=4 → CONFLICT dengan 0004!
 *
 * ✅  Pakai MAX:
 *   Ambil nomor terbesar yang ada (mis. 0004), lalu +1 = 0005. Aman.
 *
 * ⚠️  Kenapa `SELECT ... FOR UPDATE` (raw query), bukan `findFirst` + isolation level:
 *   Sebelumnya pakai `findFirst` di dalam transaksi `SERIALIZABLE`, dengan asumsi
 *   itu cukup mencegah 2 request bersamaan menghasilkan nomor yang sama. Ternyata
 *   TIDAK — di MySQL/InnoDB, `SERIALIZABLE` mengubah `SELECT` biasa jadi *shared*
 *   locking read, dan 2 transaksi boleh sama-sama pegang shared lock di baris yang
 *   sama secara bersamaan. Akibatnya 2 transaksi bisa sama-sama baca MAX yang sama,
 *   sama-sama hitung nomor yang sama, dan baru bentrok saat INSERT → P2002
 *   (kejadian nyata: 2 invoice race, lihat riwayat perbaikan 2026-07-20).
 *   `FOR UPDATE` eksplisit mengambil *exclusive* lock, jadi transaksi kedua
 *   benar-benar menunggu transaksi pertama commit sebelum baca nomor berikutnya.
 *
 * @example
 *   // Juli 2026, invoice terakhir = 0003/JL/0726:
 *   await generateDocNo({ prisma: tx, docCode: 'JL', fieldName: 'invoiceNo', tableName: 'invoices' })
 *   // → "0004/JL/0726"
 */
export async function generateDocNo(params: DocNumberParams): Promise<string> {
  const { prisma, docCode, fieldName, tableName, date = new Date() } = params;

  if (ALLOWED_DOC_TABLES[tableName] !== fieldName) {
    throw new Error(
      `generateDocNo: kombinasi tableName/fieldName tidak dikenal ("${tableName}"/"${fieldName}") — tolak demi mencegah SQL injection lewat raw query`,
    );
  }

  const mmyy   = getMmYy(date);
  const prefix  = `/${docCode}/${mmyy}`;   // mis. "/JL/0726"

  // Ambil dokumen dengan nomor terbesar di bulan & kode yang sama, dengan
  // exclusive lock (FOR UPDATE) supaya transaksi lain yang mencoba generate
  // nomor untuk bulan+kode yang sama harus menunggu transaksi ini selesai.
  // orderBy string descending bekerja karena format 4-digit zero-padded
  // memastikan urutan leksikografis = urutan numerik (0001 < 0002 < ... < 9999).
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT \`${fieldName}\` FROM \`${tableName}\` WHERE \`${fieldName}\` LIKE ? ORDER BY \`${fieldName}\` DESC LIMIT 1 FOR UPDATE`,
    `%${prefix}`,
  )) as Array<Record<string, string>>;

  let nextSeq = 1;
  if (rows.length > 0) {
    // Format: "0169/JL/0726" → ambil bagian pertama sebelum "/"
    const lastSeq = parseInt(rows[0][fieldName].split('/')[0], 10);
    if (!isNaN(lastSeq)) {
      nextSeq = lastSeq + 1;
    }
  }

  const seq = String(nextSeq).padStart(4, '0');
  return `${seq}/${docCode}/${mmyy}`;
}
