const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets['AKUN" YG DI PAKAI (BUKU BESAR)'];
const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

const accounts = [];
// Row 6 has headers: B: Account Code, C: Account Name
// Rows start from 9 (index 8)
for (let i = 8; i < data.length; i++) {
  const row = data[i];
  if (!row) continue;
  const code = row[1]; // Column B
  const name = row[2]; // Column C
  if (code && name && typeof code === 'string' && code.trim().length > 0) {
    accounts.push({
      code: code.trim(),
      name: name.trim(),
      rowNum: i + 1
    });
  }
}

console.log('Total accounts found in Excel:', accounts.length);
console.log('Sample accounts (first 20):');
console.log(accounts.slice(0, 20));
console.log('Sample accounts (last 20):');
console.log(accounts.slice(-20));
