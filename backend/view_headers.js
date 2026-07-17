const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets['AKUN" YG DI PAKAI (BUKU BESAR)'];

console.log('--- Columns A to J for Rows 1 to 8 ---');
for (let r = 1; r <= 8; r++) {
  const cells = {};
  for (let c = 0; c < 10; c++) {
    const colName = String.fromCharCode(65 + c);
    const cellRef = `${colName}${r}`;
    const cell = sheet[cellRef];
    if (cell) {
      cells[colName] = cell.v + (cell.f ? ` (F: ${cell.f})` : '');
    }
  }
  console.log(`Row ${r}:`, cells);
}
