// Konversi angka ke terbilang bahasa Indonesia untuk dokumen resmi.
// Contoh: 1250000 -> "satu juta dua ratus lima puluh ribu rupiah"

const SATUAN = [
  '',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
];

function toWords(n: number): string {
  n = Math.floor(n);
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${toWords(n - 10)} belas`;
  if (n < 100) {
    const sisa = n % 10;
    return `${toWords(Math.floor(n / 10))} puluh${sisa ? ' ' + toWords(sisa) : ''}`;
  }
  if (n < 200) {
    const sisa = n - 100;
    return `seratus${sisa ? ' ' + toWords(sisa) : ''}`;
  }
  if (n < 1000) {
    const sisa = n % 100;
    return `${toWords(Math.floor(n / 100))} ratus${sisa ? ' ' + toWords(sisa) : ''}`;
  }
  if (n < 2000) {
    const sisa = n - 1000;
    return `seribu${sisa ? ' ' + toWords(sisa) : ''}`;
  }
  if (n < 1_000_000) {
    const sisa = n % 1000;
    return `${toWords(Math.floor(n / 1000))} ribu${sisa ? ' ' + toWords(sisa) : ''}`;
  }
  if (n < 1_000_000_000) {
    const sisa = n % 1_000_000;
    return `${toWords(Math.floor(n / 1_000_000))} juta${sisa ? ' ' + toWords(sisa) : ''}`;
  }
  if (n < 1_000_000_000_000) {
    const sisa = n % 1_000_000_000;
    return `${toWords(Math.floor(n / 1_000_000_000))} miliar${sisa ? ' ' + toWords(sisa) : ''}`;
  }
  const sisa = n % 1_000_000_000_000;
  return `${toWords(Math.floor(n / 1_000_000_000_000))} triliun${sisa ? ' ' + toWords(sisa) : ''}`;
}

export function terbilang(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  if (rounded === 0) return 'nol rupiah';
  const words = toWords(Math.abs(rounded)).replace(/\s+/g, ' ').trim();
  const prefix = rounded < 0 ? 'minus ' : '';
  return `${prefix}${words} rupiah`;
}
