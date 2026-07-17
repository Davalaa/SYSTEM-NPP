const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);

console.log('Sheet Names:', workbook.SheetNames);

const refs = new Set();
workbook.SheetNames.forEach(sheetName => {
  const sheet = workbook.Sheets[sheetName];
  Object.keys(sheet).forEach(cellRef => {
    const cell = sheet[cellRef];
    if (cell && cell.f) {
      // Find matches like [1]SheetName or sheet references
      const formula = cell.f;
      const matches = formula.match(/\[\d+\]\w+|'[^']+'!\w+|\w+!\w+/g);
      if (matches) {
        matches.forEach(m => refs.add(m));
      }
    }
  });
});

console.log('All unique formula references found:');
console.log(Array.from(refs));
