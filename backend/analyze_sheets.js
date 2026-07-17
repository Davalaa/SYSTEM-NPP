const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);

let output = '';

function inspectSheet(sheetName, maxRows = 150, maxCols = 8) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    output += `Sheet "${sheetName}" not found.\n`;
    return;
  }
  output += `\n=========================================\n`;
  output += `SHEET: ${sheetName}\n`;
  output += `=========================================\n`;
  
  for (let r = 1; r <= maxRows; r++) {
    const rowCells = [];
    for (let c = 0; c < maxCols; c++) {
      const colName = String.fromCharCode(65 + c);
      const cellRef = `${colName}${r}`;
      const cell = sheet[cellRef];
      if (cell && (cell.v !== undefined || cell.f !== undefined)) {
        let display = `${colName}: ${JSON.stringify(cell.v)}`;
        if (cell.f) {
          display += ` [F: ${cell.f}]`;
        }
        rowCells.push(display);
      }
    }
    if (rowCells.length > 0) {
      output += `Row ${r}: ${rowCells.join(' | ')}\n`;
    }
  }
}

inspectSheet('NERACA', 120, 10);
inspectSheet('EKUITAS', 40, 10);
inspectSheet('LAP LABA RUGI', 80, 10);
inspectSheet('LAP ARUS KAS', 120, 10);
inspectSheet('AKUN YG MASUK LAP KEU', 150, 10);

fs.writeFileSync(path.join(__dirname, 'sheets_analysis.txt'), output, 'utf-8');
console.log('Done writing analysis to sheets_analysis.txt');
