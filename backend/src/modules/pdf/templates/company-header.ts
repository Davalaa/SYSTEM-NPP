import type { Content } from 'pdfmake/interfaces';
import { NPP_LOGO_BASE64 } from './npp-logo';

// Satu skala ukuran font untuk SEMUA dokumen PDF transaksional (Invoice, PO,
// SPH) — supaya tidak ada elemen yang lupa diberi fontSize dan jatuh ke
// default pdfmake yang beda-beda per file. Selalu pakai konstanta ini,
// jangan hardcode angka fontSize baru di template manapun.
export const PDF_FONT = {
  letterDocTitle: 15, // judul surat di halaman 1 (SURAT PENGANTAR TAGIHAN, dll)
  letterCompanyName: 11, // nama perusahaan di kop halaman 1 (letter style)
  docTitle: 13, // judul dokumen di kop Faktur/PO/Lampiran (buildFakturHeader)
  companyName: 11, // nama perusahaan di kop Faktur/PO/Lampiran
  companyInfo: 8, // alamat/telp/IDAK/CDOB/info bank
  fieldLabel: 8, // label kolom kiri (No Invoice:, dll)
  fieldValue: 8, // isi field label:value
  tableHeader: 8, // header tabel item
  tableCell: 8, // SEMUA sel isi tabel item (No, Kode, Nama, Jml, Satuan, dll)
  summaryLabel: 9, // label ringkasan (Subtotal, PPN, dll)
  summaryValue: 9, // nilai ringkasan
  summaryTotal: 10, // baris TOTAL/TOTAL AKHIR yang di-bold
  note: 9, // Keterangan/Terbilang/Catatan
  body: 9, // paragraf isi surat pengantar (halaman 1)
  signature: 9, // Hormat Kami/Penerima
  caption: 8, // teks kecil sekunder (jabatan penandatangan, dll)
  footerFinePrint: 7, // footer cetak (timestamp + user) di PO
} as const;

// Data kop surat diambil dari CompanySetting (halaman Pengaturan Perusahaan).
export interface CompanyInfo {
  companyName: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  npwp?: string | null;
  licenseNumbers?: string | null; // satu izin per baris
  idak?: string | null;
  cdob?: string | null;
  bankName?: string | null;
  bankAccountName?: string | null;
  bankAccountNo?: string | null;
  logoBase64?: string | null;
  city?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  sphSignatoryName?: string | null;
  sphSignatoryTitle?: string | null;
}

export const FALLBACK_COMPANY: CompanyInfo = {
  companyName: 'PT. NUSA PHARMA PERSADA',
  address: 'Bekasi, Jawa Barat',
  phone: '(021) 0000-0000',
  email: 'info@nusapharmapersada.co.id',
  npwp: '01.234.567.8-051.000',
  licenseNumbers: 'NIB: 1234567890123',
  city: 'Bekasi',
};

/**
 * Kop surat standar: logo + nama perusahaan + alamat + no HP +
 * no izin legal, dengan judul dokumen di kanan.
 */
export function buildCompanyHeader(
  company: CompanyInfo | null | undefined,
  docTitle: string,
  docNumber: string,
): Content[] {
  const info = company ?? FALLBACK_COMPANY;
  const logo = info.logoBase64 || NPP_LOGO_BASE64;

  const infoLines: Content[] = [
    { text: info.companyName, style: 'companyName' },
  ];

  if (info.address) {
    infoLines.push({ text: info.address, style: 'companyInfo' });
  }

  const contact = [
    info.phone ? `Telp/HP: ${info.phone}` : null,
    info.email ? `Email: ${info.email}` : null,
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contact) {
    infoLines.push({ text: contact, style: 'companyInfo' });
  }

  if (info.npwp) {
    infoLines.push({ text: `NPWP: ${info.npwp}`, style: 'companyInfo' });
  }

  if (info.licenseNumbers) {
    for (const line of info.licenseNumbers.split('\n')) {
      const trimmed = line.trim();
      if (trimmed) {
        infoLines.push({ text: trimmed, style: 'companyInfo' });
      }
    }
  }

  return [
    {
      columns: [
        {
          width: 60,
          image: logo,
          fit: [55, 55],
          margin: [0, 0, 10, 0],
        },
        {
          width: '*',
          stack: infoLines,
        },
        {
          width: 'auto',
          stack: [
            { text: docTitle, style: 'docTitle', alignment: 'right' },
            { text: docNumber, style: 'docNumber', alignment: 'right' },
          ],
        },
      ],
    },
    {
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 10,
          x2: 515,
          y2: 10,
          lineWidth: 1,
          lineColor: '#cccccc',
        },
      ],
    },
  ];
}

/** Logo + nama perusahaan (center) + garis pemisah, tanpa judul dokumen. */
export function buildLetterLogoBlock(
  company: CompanyInfo | null | undefined,
): Content[] {
  const info = company ?? FALLBACK_COMPANY;
  const logo = info.logoBase64 || NPP_LOGO_BASE64;

  return [
    { image: logo, width: 70, alignment: 'center' },
    {
      text: info.companyName,
      style: 'letterCompanyName',
      alignment: 'center',
      margin: [0, 4, 0, 6],
    },
    {
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: 515,
          y2: 0,
          lineWidth: 1,
          lineColor: '#333333',
        },
      ],
    },
  ];
}

/**
 * Kop surat resmi bergaya "Surat" (logo & nama perusahaan center, judul
 * dokumen di bawahnya) — dipakai untuk SPH dan surat pengantar Invoice,
 * beda gaya dari buildCompanyHeader yang dipakai dokumen transaksi biasa.
 */
export function buildLetterHeader(
  company: CompanyInfo | null | undefined,
  docTitle: string,
): Content[] {
  return [
    ...buildLetterLogoBlock(company),
    {
      text: docTitle,
      style: 'letterDocTitle',
      alignment: 'center',
      margin: [0, 8, 0, 10],
    },
  ];
}

/**
 * Kop dokumen transaksional bergaya "Faktur/PO" satu-halaman: logo di kiri,
 * judul dokumen + identitas perusahaan (alamat, telp, IDAK, CDOB) di tengah,
 * dan baris label:value transaksi (No Transaksi, Tanggal, dll) di kanan —
 * meniru tata letak sistem lama. `extraLeftLines` dipakai untuk info
 * tambahan di bawah identitas perusahaan (mis. info rekening bank di Faktur).
 */
export function buildFakturHeader(
  company: CompanyInfo | null | undefined,
  docTitle: string,
  rightRows: { label: string; value: string }[],
  extraLeftLines: Content[] = [],
  logoMarginTop: number = 0,
): Content[] {
  const info = company ?? FALLBACK_COMPANY;
  const logo = info.logoBase64 || NPP_LOGO_BASE64;

  const leftLines: Content[] = [
    { text: docTitle, bold: true, fontSize: PDF_FONT.docTitle, margin: [0, 0, 0, 2] },
    { text: info.companyName, bold: true, fontSize: PDF_FONT.companyName, color: '#0f766e' },
  ];

  if (info.address) {
    leftLines.push({ text: info.address, fontSize: PDF_FONT.companyInfo, color: '#374151' });
  }
  if (info.phone) {
    leftLines.push({ text: info.phone, fontSize: PDF_FONT.companyInfo, color: '#374151' });
  }
  if (info.idak) {
    leftLines.push({ text: `IDAK : ${info.idak}`, fontSize: PDF_FONT.companyInfo, color: '#374151' });
  }
  if (info.cdob) {
    leftLines.push({ text: `CDOB : ${info.cdob}`, fontSize: PDF_FONT.companyInfo, color: '#374151' });
  }
  leftLines.push(...extraLeftLines);

  const rightStack: Content[] = rightRows.map((row) => ({
    columns: [
      { text: row.label, width: 68, fontSize: PDF_FONT.fieldLabel, color: '#374151' },
      { text: ':', width: 8, fontSize: PDF_FONT.fieldLabel, color: '#374151' },
      { text: row.value || '', width: '*', fontSize: PDF_FONT.fieldValue, color: '#111827' },
    ],
    margin: [0, 1, 0, 1] as [number, number, number, number],
  }));

  return [
    {
      columns: [
        { width: 95, image: logo, fit: [92, 92], margin: [0, logoMarginTop, 0, 0] },
        { width: '*', stack: leftLines, margin: [10, 0, 10, 0] },
        { width: 230, stack: rightStack },
      ],
    },
    {
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 8,
          x2: 515,
          y2: 8,
          lineWidth: 1,
          lineColor: '#333333',
        },
      ],
    },
  ];
}

/** Footer alamat perusahaan, tampil di tiap halaman surat (SPH & Invoice). */
export function buildLetterFooterFn(
  company: CompanyInfo | null | undefined,
): () => Content {
  const info = company ?? FALLBACK_COMPANY;
  const contact = [info.address, info.phone ? `PHONE : ${info.phone}` : null]
    .filter(Boolean)
    .join('  ');

  return () => ({
    margin: [40, 10, 40, 0],
    stack: [
      {
        text: info.companyName,
        alignment: 'center',
        bold: true,
        fontSize: 10,
        color: '#111827',
      },
      {
        text: contact,
        alignment: 'center',
        fontSize: 8,
        color: '#6b7280',
      },
    ],
  });
}
