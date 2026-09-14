import * as XLSX from 'xlsx';

export interface ExcelColumn {
  header: string;
  key: string;
}

// Karakter yang bikin Excel/LibreOffice membaca isi cell sebagai FORMULA,
// bukan teks biasa (mis. nama customer diisi `=cmd|'/c calc'!A0`). Nilai
// yang datang dari input user (nama, catatan, dst.) bisa mengandung ini,
// jadi wajib dinetralkan sebelum ditulis ke .xlsx — bukan cuma masalah
// tampilan, formula aktif bisa dieksekusi begitu staf buka filenya.
const FORMULA_TRIGGER_CHARS = ['=', '+', '-', '@', '\t', '\r'];

function neutralizeFormula(value: unknown): unknown {
  if (typeof value !== 'string' || value.length === 0) return value;
  return FORMULA_TRIGGER_CHARS.includes(value[0]) ? `'${value}` : value;
}

// Bangun file .xlsx dari daftar baris data mentah (satu baris = satu record),
// dipakai untuk export rekap laporan/produk supaya admin bisa olah sendiri di Excel.
export function buildExcelBuffer(
  sheetName: string,
  columns: ExcelColumn[],
  rows: Record<string, unknown>[],
): Buffer {
  const data = rows.map((row) => {
    const record: Record<string, unknown> = {};
    for (const col of columns) {
      record[col.header] = neutralizeFormula(row[col.key] ?? '');
    }
    return record;
  });

  const worksheet = XLSX.utils.json_to_sheet(data, {
    header: columns.map((c) => c.header),
  });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
