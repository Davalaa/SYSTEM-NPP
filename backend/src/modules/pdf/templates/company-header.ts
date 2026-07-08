import type { Content } from 'pdfmake/interfaces';
import { NPP_LOGO_BASE64 } from './npp-logo';

// Data kop surat diambil dari CompanySetting (halaman Pengaturan Perusahaan).
export interface CompanyInfo {
  companyName: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  npwp?: string | null;
  licenseNumbers?: string | null; // satu izin per baris
  bankName?: string | null;
  bankAccountName?: string | null;
  bankAccountNo?: string | null;
  logoBase64?: string | null;
  city?: string | null;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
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
        { type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1, lineColor: '#333333' },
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

/** Footer alamat perusahaan, tampil di tiap halaman surat (SPH & Invoice). */
export function buildLetterFooterFn(
  company: CompanyInfo | null | undefined,
): () => Content {
  const info = company ?? FALLBACK_COMPANY;
  const contact = [
    info.address,
    info.phone ? `PHONE : ${info.phone}` : null,
  ]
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
