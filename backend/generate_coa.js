const fs = require('fs');

const text = fs.readFileSync('buku_besar_output.txt', 'utf8');
const lines = text.split('\n');

const coa = [];
let currentParents = []; // stack of parents

for (const line of lines) {
  if (!line.startsWith('Row ')) continue;
  
  // Example line:
  // Row 9: A: 1 | B: "10000000" | C: "ASET" | D: 0 [F: +D10+D17+D29+D34+D38+D37+D43+D47]
  // Row 10: A: 2 [F: +A9+1] | B: "11000000" | C: "Investasi" | D: 0 [F: +D11+D14]
  // Row 12: A: 4 [F: +A11+1] | B: "11110100" | C: "Deposito ………………." | D: 0 | E: 29176437
  
  const m = line.match(/B: "(\d+)" \| C: "(.*?)"/);
  if (!m) continue;
  
  const code = m[1];
  const name = m[2];
  
  const hasFormula = line.includes('[F:');
  const isHeader = line.includes('[F:') && line.includes('D: 0 [F:'); // D column has formula
  
  let type = 'ASSET';
  if (code.startsWith('2')) type = 'LIABILITY';
  else if (code.startsWith('3')) type = 'EQUITY';
  else if (code.startsWith('4') || code.startsWith('7')) type = 'REVENUE';
  else if (code.startsWith('5') || code.startsWith('6') || code.startsWith('8')) type = 'EXPENSE';

  coa.push({
    code,
    name,
    type,
    isHeader,
    parentCode: null, // will resolve next
  });
}

// We can infer parent by code prefix. For example:
// 10000000 is root
// 11000000 is child of 10000000
// 11110000 is child of 11000000
// 11110100 is child of 11110000
// We can just find the longest matching prefix that is a header!

for (let i = 0; i < coa.length; i++) {
  const account = coa[i];
  
  // Find parent: the closest header before this account in the list whose code is a prefix,
  // OR the header that covers it. Actually, looking at the codes:
  // ASET = 10000000
  // Investasi = 11000000 (child of ASET)
  // Deposito = 11110000 (child of Investasi)
  // Piutang = 13000000 (child of ASET)
  // Persediaan = 15010000 (child of ASET... wait, 15010000 is NOT a header, it's leaf? Let's check.)
  
  let bestParent = null;
  let maxPrefixLength = 0;
  
  for (let j = i - 1; j >= 0; j--) {
    const candidate = coa[j];
    if (candidate.isHeader) {
      // How to determine if candidate is parent?
      // Usually, if candidate.code has trailing zeros, we ignore them for prefix.
      const candidatePrefix = candidate.code.replace(/0+$/, '');
      if (account.code.startsWith(candidatePrefix) && candidatePrefix.length > maxPrefixLength) {
        bestParent = candidate;
        maxPrefixLength = candidatePrefix.length;
      }
    }
  }
  
  // Wait, for '15010000', ASET is 10000000. Prefix of ASET is '1'. '15010000' starts with '1'.
  // So ASET is parent!
  if (bestParent && bestParent.code !== account.code) {
    account.parentCode = bestParent.code;
  }
}

// Write to ts
let tsOut = `import { AccountType } from '@prisma/client';

export interface CoaEntry {
  code: string;
  name: string;
  type: AccountType;
  isHeader: boolean;
  parentCode: string | null;
}

export const CHART_OF_ACCOUNTS: CoaEntry[] = [\n`;

for (const a of coa) {
  tsOut += `  { code: '${a.code}', name: '${a.name.replace(/'/g, "\\'")}', type: '${a.type}', isHeader: ${a.isHeader}, parentCode: ${a.parentCode ? `'${a.parentCode}'` : 'null'} },\n`;
}
tsOut += `];\n`;

fs.writeFileSync('generated_coa.ts', tsOut);
console.log('done generated_coa.ts');
