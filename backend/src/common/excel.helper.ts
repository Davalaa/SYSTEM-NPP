import * as XLSX from 'xlsx';

export interface ExcelColumn {
  header: string;
  key: string;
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
      record[col.header] = row[col.key] ?? '';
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
