const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets['AKUN" YG DI PAKAI (BUKU BESAR)'];
const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

console.log('Summary and detail rows comparison (rows 9, 10, 17, 18, 19):');
[9, 10, 17, 18, 19].forEach(rNum => {
  const row = data[rNum - 1];
  const cells = {};
  for (let c = 0; c < 10; c++) {
    const colName = String.fromCharCode(65 + c);
    const cellRef = `${colName}${rNum}`;
    const cell = sheet[cellRef];
    if (cell) {
      cells[colName] = `${cell.v}${cell.f ? ' (F: ' + cell.f + ')' : ''}`;
    }
  }
  console.log(`Row ${rNum}:`, cells);
});
