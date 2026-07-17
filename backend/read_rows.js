const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets['AKUN" YG DI PAKAI (BUKU BESAR)'];
const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

console.log('--- Row 6 (Headers) ---');
console.log(data[5]);

console.log('--- Row 9 (First account row) ---');
console.log(data[8]);

console.log('--- Row 12 (Deposito account) ---');
console.log(data[11]);

console.log('--- Row 19 (Kas IDR account) ---');
console.log(data[18]);

console.log('--- Row 23 (Bank BNI account) ---');
console.log(data[22]);

console.log('--- Row 63 (Utang Pajak account) ---');
console.log(data[62]);

console.log('--- Row 90 (Modal Saham account) ---');
// Let's find Modal Saham row number
for (let i = 0; i < data.length; i++) {
  if (data[i] && data[i].includes('Modal Saham')) {
    console.log(`--- Row ${i + 1} (${data[i][2]}) ---`);
    console.log(data[i]);
  }
}
