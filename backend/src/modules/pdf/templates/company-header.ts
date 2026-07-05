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
}

export const FALLBACK_COMPANY: CompanyInfo = {
  companyName: 'PT. NUSA PHARMA PERSADA',
  address: 'Bekasi, Jawa Barat',
  phone: '(021) 0000-0000',
  email: 'info@nusapharmapersada.co.id',
  npwp: '01.234.567.8-051.000',
  licenseNumbers: 'NIB: 1234567890123',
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
