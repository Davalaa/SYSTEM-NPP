const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath, { cellStyles: true });
let output = '';
function inspectSheet(sheetName, maxRows = 160, maxCols = 8) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) { output += `Sheet '${sheetName}' not found.\n`; return; }
  output += `\n=== SHEET: ${sheetName} ===\n`;
  for (let r = 1; r <= maxRows; r++) {
    const rowCells = [];
    for (let c = 0; c < maxCols; c++) {
      const colName = String.fromCharCode(65 + c);
      const cell = sheet[`${colName}${r}`];
      if (cell && (cell.v !== undefined || cell.f !== undefined)) {
        let display = `${colName}: ${JSON.stringify(cell.v)}`;
        if (cell.f) display += ` [F: ${cell.f}]`;
        rowCells.push(display);
      }
    }
    if (rowCells.length > 0) output += `Row ${r}: ${rowCells.join(' | ')}\n`;
  }
}
inspectSheet('AKUN" YG DI PAKAI (BUKU BESAR)', 160, 5);
fs.writeFileSync('buku_besar_output.txt', output);
console.log('done');
