const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);

const sheet = workbook.Sheets['AKUN YG MASUK LAP KEU'];
console.log('--- AKUN YG MASUK LAP KEU Rows 80 to 95 ---');
for (let r = 80; r <= 95; r++) {
  const rowCells = [];
  for (let c = 0; c < 8; c++) {
    const colName = String.fromCharCode(65 + c);
    const cellRef = `${colName}${r}`;
    const cell = sheet[cellRef];
    if (cell) {
      rowCells.push(`${colName}: ${JSON.stringify(cell.v)} (${cell.f || 'no-formula'})`);
    }
  }
  if (rowCells.length > 0) {
    console.log(`Row ${r}:`, rowCells.join(' | '));
  }
}
