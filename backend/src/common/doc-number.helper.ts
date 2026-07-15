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

export interface DocNumberParams {
  /** Prisma client (any) untuk query count */
  prisma: any;
  /** Kode dokumen, mis. 'JL', 'PB', 'VB', 'SO', 'QB' */
  docCode: string;
  /** Field nama kolom di tabel, mis. 'invoiceNo', 'purchaseOrderNo' */
  fieldName: string;
  /** Nama tabel Prisma delegate (prisma[model]), mis. 'invoice', 'purchaseOrder' */
  model: string;
  /** Tanggal dokumen (default: sekarang) */
  date?: Date;
}

/**
 * Generate nomor dokumen NPP dengan format: {SEQ}/{KODE}/{MMYY}
 *
 * Nomor urut dihitung dari jumlah dokumen yang sudah ada dengan prefix
 * {KODE}/{MMYY} yang sama pada bulan itu, lalu ditambahkan 1.
 * Dengan cara ini nomor urut reset otomatis setiap bulan baru.
 *
 * @example
 *   // Juli 2026, invoice ke-169:
 *   await generateDocNo({ prisma, docCode: 'JL', fieldName: 'invoiceNo', model: 'invoice' })
 *   // → "0169/JL/0726"
 */
export async function generateDocNo(params: DocNumberParams): Promise<string> {
  const { prisma, docCode, fieldName, model, date = new Date() } = params;

  const bulan = getBulanKode(date);
  const mmyy   = getMmYy(date);
  const prefix  = `/${docCode}/${mmyy}`;   // mis. "/JL/0726"

  // Hitung dokumen yang sudah ada pada bulan & kode yang sama
  const count: number = await prisma[model].count({
    where: {
      [fieldName]: { endsWith: prefix },
    },
  });

  const seq = String(count + 1).padStart(4, '0');
  return `${seq}/${docCode}/${mmyy}`;
}
