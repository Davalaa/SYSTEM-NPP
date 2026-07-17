const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets['AKUN" YG DI PAKAI (BUKU BESAR)'];
const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

let output = '';

for (let i = 8; i < data.length; i++) {
  const row = data[i];
  if (!row) continue;
  const code = row[1];
  const name = row[2];
  if (code && name && typeof code === 'string' && code.trim().length > 0) {
    output += `${code.trim()}|||${name.trim()}\n`;
  }
}

fs.writeFileSync(path.join(__dirname, 'accounts_list.txt'), output, 'utf-8');
console.log('Done');
