const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets['AKUN" YG DI PAKAI (BUKU BESAR)'];
const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

console.log('Checking rows where column D (index 3) is non-zero or has formula:');
for (let i = 8; i < data.length; i++) {
  const row = data[i];
  if (!row) continue;
  const code = row[1];
  const name = row[2];
  const cellRef = `D${i + 1}`;
  const cell = sheet[cellRef];
  if (cell && (cell.v !== 0 && cell.v !== undefined && cell.v !== '' || cell.f)) {
    console.log(`Row ${i + 1}: Code=${code}, Name=${name}, D_Value=${cell.v}, D_Formula=${cell.f || 'none'}`);
  }
}
