import type {
  Content,
  TDocumentDefinitions,
  TableCell,
} from 'pdfmake/interfaces';
import { terbilang } from '../terbilang';
import {
  buildLetterHeader,
  CompanyInfo,
  FALLBACK_COMPANY,
  PDF_FONT,
} from './company-header';

interface OotOrderItem {
  namaObat: string;
  zatAktif: string;
  bentukSediaan: string;
  kekuatan: string;
  jumlah: number;
}

interface OotOrderData {
  letterNo: string;
  docTitle: string;
  letterDate: Date;
  vendor: { name: string; address: string | null; phone: string | null };
  items: OotOrderItem[];
  note?: string | null;
  introText?: string | null;
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function terbilangQty(value: number): string {
  const words = terbilang(value).replace(/ rupiah$/, '');
  return words.replace(/\b\w/g, (c) => c.toUpperCase());
}

function labelRow(label: string, value: string, width = 120): Content {
  return {
    columns: [
      { text: label, width, fontSize: PDF_FONT.fieldLabel },
      { text: ':', width: 10, fontSize: PDF_FONT.fieldLabel },
      { text: value, width: '*', fontSize: PDF_FONT.fieldValue },
    ],
    margin: [0, 1, 0, 1],
  };
}

export function buildOotOrderPdf(
  order: OotOrderData,
  company?: CompanyInfo | null,
): TDocumentDefinitions {
  const info = company ?? FALLBACK_COMPANY;
  const cityDate = info.city
    ? `${info.city}, ${formatDate(order.letterDate)}`
    : formatDate(order.letterDate);

  const itemRows: TableCell[][] = order.items.map((item) => [
    { text: item.namaObat, fontSize: PDF_FONT.tableCell, alignment: 'center' },
    { text: item.zatAktif, fontSize: PDF_FONT.tableCell, alignment: 'center' },
    { text: item.bentukSediaan, fontSize: PDF_FONT.tableCell, alignment: 'center' },
    { text: item.kekuatan, fontSize: PDF_FONT.tableCell, alignment: 'center' },
    { text: String(item.jumlah), fontSize: PDF_FONT.tableCell, alignment: 'center' },
    { text: terbilangQty(item.jumlah), fontSize: PDF_FONT.tableCell, alignment: 'center' },
  ]);

  const body: Content[] = [
    ...buildLetterHeader(info, order.docTitle),

    {
      text: `Nomor : ${order.letterNo}`,
      alignment: 'center',
      fontSize: PDF_FONT.note,
      margin: [0, -6, 0, 14],
    },

    { text: 'Yang bertanda tangan dibawah ini :', fontSize: PDF_FONT.note, margin: [0, 0, 0, 6] },
    labelRow('Nama', info.signatoryName ?? '-'),
    labelRow('Jabatan', 'Apoteker Penanggung Jawab (APJ)'),

    {
      text: order.introText && order.introText.trim() !== ''
        ? order.introText
        : 'Mengajukan pesanan obat mengandung Obat-Obat Tertentu kepada :',
      fontSize: PDF_FONT.note,
      margin: [0, 14, 0, 6],
    },
    labelRow('Nama Distributor', order.vendor.name),
    labelRow('Alamat', order.vendor.address ?? '-'),
    labelRow('Telp', order.vendor.phone ?? '-'),

    {
      text: 'Dengan obat yang dipesan adalah :',
      fontSize: PDF_FONT.note,
      margin: [0, 14, 0, 8],
    },
    {
      table: {
        headerRows: 1,
        widths: ['*', '*', 70, 65, 45, '*'],
        body: [
          [
            { text: 'NAMA OBAT', style: 'tableHeader', alignment: 'center' },
            { text: 'ZAT AKTIF', style: 'tableHeader', alignment: 'center' },
            { text: 'BENTUK SEDIAAN', style: 'tableHeader', alignment: 'center' },
            { text: 'KEKUATAN', style: 'tableHeader', alignment: 'center' },
            { text: 'JUMLAH', style: 'tableHeader', alignment: 'center' },
            { text: 'TERBILANG', style: 'tableHeader', alignment: 'center' },
          ],
          ...itemRows,
        ],
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => '#000000',
        vLineColor: () => '#000000',
        paddingTop: () => 4,
        paddingBottom: () => 4,
      },
    },

    ...(order.note
      ? [
        {
          margin: [0, 10, 0, 0] as [number, number, number, number],
          text: [{ text: 'Catatan: ', bold: true }, order.note],
          fontSize: PDF_FONT.note,
        },
      ]
      : []),

    {
      text: 'Pesanan tersebut akan dipergunakan untuk :',
      fontSize: PDF_FONT.note,
      margin: [0, 16, 0, 6],
    },
    labelRow('Nama sarana', info.companyName),
    labelRow('Alamat sarana', info.address ?? '-'),

    {
      margin: [0, 24, 0, 0],
      columns: [
        { width: '*', text: '' },
        {
          width: 220,
          stack: [
            {
              text: cityDate,
              alignment: 'center',
              fontSize: PDF_FONT.note,
              margin: [0, 0, 0, (info.signatureInvoiceBase64 || info.stampBase64) ? 0 : 55],
            },

            ...(info.signatureInvoiceBase64 || info.stampBase64
              ? [
                  {
                    margin: [0, 10, 0, 0] as [number, number, number, number],
                    stack: [
                      ...(info.stampBase64
                        ? [{ image: info.stampBase64, width: 130, alignment: 'center' as const, margin: [0, 0, 0, 0] as [number, number, number, number] }]
                        : []),
                      ...(info.signatureInvoiceBase64
                        ? [{ image: info.signatureInvoiceBase64, width: 160, alignment: 'center' as const, margin: info.stampBase64 ? [-15, -75, 0, 0] as [number, number, number, number] : [0, 10, 0, 0] as [number, number, number, number] }]
                        : []),
                    ],
                  },
                ]
              : [{ text: '', margin: [0, 0, 0, 55] as [number, number, number, number] }]),

            ...(info.signatoryName
              ? [
                  {
                    text: info.signatoryName,
                    alignment: 'center' as const,
                    fontSize: PDF_FONT.signature,
                    bold: true,
                    decoration: 'underline' as const,
                    margin: [0, 5, 0, 0] as [number, number, number, number],
                  },
                ]
              : [
                  {
                    text: '(________________________)',
                    alignment: 'center' as const,
                    fontSize: PDF_FONT.signature,
                  },
                ]),

            ...(info.signatoryTitle
              ? [
                  {
                    text: `Sipa : ${info.signatoryTitle}`,
                    alignment: 'center' as const,
                    fontSize: PDF_FONT.caption,
                    margin: [0, 3, 0, 0] as [number, number, number, number],
                  },
                ]
              : []),
          ],
        },
      ],
    },
  ];

  return {
    pageSize: 'A4',
    pageMargins: [50, 40, 50, 50],

    content: body,

    styles: {
      letterCompanyName: {
        fontSize: PDF_FONT.letterCompanyName,
        bold: true,
        color: '#000000',
      },
      letterDocTitle: {
        fontSize: PDF_FONT.letterDocTitle,
        bold: true,
        decoration: 'underline',
        color: '#111827',
        lineHeight: 1.4,
      },
      tableHeader: {
        fontSize: PDF_FONT.tableHeader,
        bold: true,
        color: '#111827',
        margin: [0, 4, 0, 4],
      },
    },

    defaultStyle: {
      font: 'Helvetica',
      fontSize: PDF_FONT.body,
    },
  };
}
