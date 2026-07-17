const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets['AKUN" YG DI PAKAI (BUKU BESAR)'];
const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

const accounts = [];
for (let i = 8; i < data.length; i++) {
  const row = data[i];
  if (!row) continue;
  const code = row[1];
  const name = row[2];
  if (code && name && typeof code === 'string' && code.trim().length > 0) {
    let type = 'ASSET';
    const firstChar = code.trim().charAt(0);
    if (firstChar === '1') type = 'ASSET';
    else if (firstChar === '2') type = 'LIABILITY';
    else if (firstChar === '3') type = 'EQUITY';
    else if (firstChar === '4' || firstChar === '7') type = 'REVENUE';
    else if (firstChar === '5' || firstChar === '6' || firstChar === '8') type = 'EXPENSE';
    
    accounts.push({
      code: code.trim(),
      name: name.trim(),
      type: type
    });
  }
}

fs.writeFileSync(path.join(__dirname, 'coa_excel.json'), JSON.stringify(accounts, null, 2));
console.log(`Exported ${accounts.length} accounts to coa_excel.json`);
