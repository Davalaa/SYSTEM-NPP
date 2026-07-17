const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets['AKUN" YG DI PAKAI (BUKU BESAR)'];
const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

console.log('List of all accounts with code and name:');
for (let i = 8; i < data.length; i++) {
  const row = data[i];
  if (!row) continue;
  const code = row[1]; // Column B
  const name = row[2]; // Column C
  if (code && name && typeof code === 'string' && code.trim().length > 0) {
    console.log(`${code.trim()} - ${name.trim()}`);
  }
}
