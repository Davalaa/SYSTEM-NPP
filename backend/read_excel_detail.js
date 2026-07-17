const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const filePath = path.join(__dirname, '..', 'excel', 'AKUN AKUN LAPORAN KEUANGAN.xlsx');
const workbook = XLSX.readFile(filePath);

let output = '';

workbook.SheetNames.forEach(sheetName => {
  const sheet = workbook.Sheets[sheetName];
  output += `\n=========================================\n`;
  output += `SHEET: ${sheetName}\n`;
  output += `=========================================\n`;
  
  const cells = Object.keys(sheet).filter(key => !key.startsWith('!'));
  
  const cellPattern = /^([A-Z]+)([0-9]+)$/;
  cells.sort((a, b) => {
    const matchA = a.match(cellPattern);
    const matchB = b.match(cellPattern);
    if (!matchA || !matchB) return 0;
    const rowA = parseInt(matchA[2], 10);
    const rowB = parseInt(matchB[2], 10);
    if (rowA !== rowB) return rowA - rowB;
    return matchA[1].localeCompare(matchB[1]);
  });

  for (const cellRef of cells) {
    const cell = sheet[cellRef];
    const hasFormula = cell.f !== undefined;
    const value = cell.v;
    if (hasFormula || (value !== undefined && value !== '' && value !== 0)) {
      output += `${cellRef}: [Value: ${JSON.stringify(value)}] [Formula: ${cell.f || 'None'}] [Type: ${cell.t}]\n`;
    }
  }
});

fs.writeFileSync(path.join(__dirname, 'excel_structure.txt'), output);
console.log('Done writing structure to excel_structure.txt');
