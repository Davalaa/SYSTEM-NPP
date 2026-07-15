import type { TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import {
  buildFakturHeader,
  CompanyInfo,
  FALLBACK_COMPANY,
  PDF_FONT,
} from './company-header';

interface SuratJalanItem {
  product: { name: string; code: string; unit: string };
  unit?: string | null;
  quantity: number;
  expiryDate?: Date | string | null;
  batchNumber?: string | null;
}

interface SuratJalanData {
  salesOrderNo: string;
  orderDate: Date;
  customer: { code: string; name: string; address: string | null; phone: string | null };
  warehouse: { name: string } | null;
  items: SuratJalanItem[];
  note: string | null;
}

function formatDate(date: Date | string | null): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function buildSuratJalanPdf(
  so: SuratJalanData,
  company?: CompanyInfo | null,
): TDocumentDefinitions {
  const info = company ?? FALLBACK_COMPANY;

  const rightRows = [
    { label: 'No. SO', value: so.salesOrderNo },
    { label: 'Tanggal', value: formatDate(so.orderDate) },
    { label: 'Pelanggan', value: `${so.customer.code}-${so.customer.name}` },
    { label: 'Alamat', value: so.customer.address ?? '-' },
    { label: 'Gudang Asal', value: so.warehouse?.name ?? '-' },
  ];

  const itemRows: TableCell[][] = so.items.map((item, index) => {
    const displayUnit =
      item.unit && item.unit.trim() !== '' ? item.unit : item.product.unit;

    return [
      { text: String(index + 1), alignment: 'center', fontSize: PDF_FONT.tableCell },
      { text: item.product.code, fontSize: PDF_FONT.tableCell, alignment: 'center' },
      { text: item.product.name, fontSize: PDF_FONT.tableCell },
      { text: String(Number(item.quantity)), alignment: 'center', fontSize: PDF_FONT.tableCell },
      { text: displayUnit, alignment: 'center', fontSize: PDF_FONT.tableCell },
      {
        text: item.expiryDate ? formatDate(item.expiryDate) : '-',
        alignment: 'center',
        fontSize: PDF_FONT.tableCell,
      },
      {
        text: item.batchNumber || '-',
        alignment: 'center',
        fontSize: PDF_FONT.tableCell,
      },
    ];
  });

  return {
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 40],

    content: [
      ...buildFakturHeader(info, 'SURAT JALAN', rightRows, [], -20),

      {
        margin: [0, 12, 0, 0],
        table: {
          headerRows: 1,
          widths: [16, 55, '*', 35, 40, 55, 65],
          body: [
            [
              { text: 'No', style: 'tableHeader', alignment: 'center' },
              { text: 'Kode Item', style: 'tableHeader', alignment: 'center' },
              { text: 'Nama Item', style: 'tableHeader' },
              { text: 'Jml', style: 'tableHeader', alignment: 'center' },
              { text: 'Satuan', style: 'tableHeader', alignment: 'center' },
              { text: 'ED', style: 'tableHeader', alignment: 'center' },
              { text: 'Batch', style: 'tableHeader', alignment: 'center' },
            ],
            ...itemRows,
          ],
        },
        layout: {
          fillColor: (rowIndex: number) => {
            if (rowIndex === 0) return '#1f2937';
            if (rowIndex % 2 === 0) return '#f9fafb';
            return null;
          },
          hLineWidth: () => 0.5,
          vLineWidth: () => 0,
          hLineColor: () => '#e5e7eb',
        },
      },

      ...(so.note
        ? [
            {
              margin: [0, 14, 0, 0] as [number, number, number, number],
              text: [{ text: 'Catatan: ', bold: true }, so.note],
              fontSize: PDF_FONT.note,
            },
          ]
        : []),

      {
        margin: [0, 30, 0, 0],
        columns: [
          {
            width: '*',
            stack: [
              { text: 'Pengirim,', alignment: 'center', fontSize: PDF_FONT.signature },
              { text: '\n\n\n\n\n\n', fontSize: PDF_FONT.signature },
              {
                text: '(________________________)',
                alignment: 'center' as const,
                fontSize: PDF_FONT.signature,
              },
              {
                text: info.companyName,
                alignment: 'center',
                fontSize: PDF_FONT.caption,
                color: '#9ca3af',
                margin: [0, 2, 0, 0],
              },
            ],
          },
          { width: '30%', text: '' },
          {
            width: '*',
            stack: [
              { text: 'Penerima,', alignment: 'center', fontSize: PDF_FONT.signature },
              {
                text: '\n\n\n\n\n\n(________________________)',
                alignment: 'center',
                fontSize: PDF_FONT.signature,
              },
              {
                text: 'Nama jelas, tanggal & stempel',
                alignment: 'center',
                fontSize: PDF_FONT.caption,
                color: '#9ca3af',
                margin: [0, 2, 0, 0],
              },
            ],
          },
        ],
      },
    ],

    styles: {
      tableHeader: {
        fontSize: PDF_FONT.tableHeader,
        bold: true,
        color: '#ffffff',
        margin: [0, 5, 0, 5],
      },
    },

    defaultStyle: {
      font: 'Helvetica',
      fontSize: PDF_FONT.body,
    },
  };
}
