import type { TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import {
  buildCompanyHeader,
  CompanyInfo,
  FALLBACK_COMPANY,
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
  customer: { name: string; address: string | null; phone: string | null };
  warehouse: { name: string } | null;
  items: SuratJalanItem[];
  note: string | null;
}

function formatDate(date: Date | string | null): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatEd(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    month: '2-digit',
    year: 'numeric',
  });
}

export function buildSuratJalanPdf(
  so: SuratJalanData,
  company?: CompanyInfo | null,
): TDocumentDefinitions {
  const info = company ?? FALLBACK_COMPANY;

  const itemRows: TableCell[][] = so.items.map((item, index) => {
    const displayUnit =
      item.unit && item.unit.trim() !== '' ? item.unit : item.product.unit;
    const edBatch = [
      item.expiryDate ? `ED: ${formatEd(item.expiryDate)}` : null,
      item.batchNumber ? `Batch: ${item.batchNumber}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    return [
      { text: String(index + 1), alignment: 'center' },
      { text: item.product.code, fontSize: 8, alignment: 'center' },
      { text: item.product.name, fontSize: 9 },
      { text: String(Number(item.quantity)), alignment: 'center' },
      { text: displayUnit, alignment: 'center' },
      { text: edBatch || '-', fontSize: 8, alignment: 'center' },
    ];
  });

  return {
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 40],

    content: [
      ...buildCompanyHeader(info, 'SURAT JALAN', so.salesOrderNo),

      {
        columns: [
          {
            width: '50%',
            stack: [
              { text: 'Kepada:', style: 'label', margin: [0, 12, 0, 4] },
              { text: so.customer.name, style: 'value', bold: true },
              { text: so.customer.address ?? '-', style: 'value' },
              { text: so.customer.phone ?? '-', style: 'value' },
            ],
          },
          {
            width: '50%',
            stack: [
              {
                columns: [
                  { text: 'Tanggal', style: 'label', width: 110 },
                  { text: formatDate(so.orderDate), style: 'value' },
                ],
                margin: [0, 12, 0, 2],
              },
              {
                columns: [
                  { text: 'No. Sales Order', style: 'label', width: 110 },
                  { text: so.salesOrderNo, style: 'value' },
                ],
                margin: [0, 0, 0, 2],
              },
              {
                columns: [
                  { text: 'Gudang Asal', style: 'label', width: 110 },
                  { text: so.warehouse?.name ?? '-', style: 'value' },
                ],
                margin: [0, 0, 0, 2],
              },
            ],
          },
        ],
      },

      {
        margin: [0, 16, 0, 0],
        table: {
          headerRows: 1,
          widths: [18, 55, '*', 45, 55, 90],
          body: [
            [
              { text: 'No', style: 'tableHeader', alignment: 'center' },
              { text: 'Kd Item', style: 'tableHeader', alignment: 'center' },
              { text: 'Nama Item', style: 'tableHeader' },
              { text: 'Jumlah', style: 'tableHeader', alignment: 'center' },
              { text: 'Satuan', style: 'tableHeader', alignment: 'center' },
              { text: 'ED & Batch', style: 'tableHeader', alignment: 'center' },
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
              fontSize: 9,
            },
          ]
        : []),

      {
        margin: [0, 40, 0, 0],
        columns: [
          {
            width: '*',
            stack: [
              { text: 'Pengirim,', alignment: 'center', fontSize: 10 },
              {
                text: '\n\n\n(________________________)',
                alignment: 'center',
                fontSize: 10,
              },
              {
                text: info.companyName,
                alignment: 'center',
                fontSize: 7,
                color: '#9ca3af',
                margin: [0, 2, 0, 0],
              },
            ],
          },
          { width: '30%', text: '' },
          {
            width: '*',
            stack: [
              { text: 'Penerima,', alignment: 'center', fontSize: 10 },
              {
                text: '\n\n\n(________________________)',
                alignment: 'center',
                fontSize: 10,
              },
              {
                text: 'Nama jelas, tanggal & stempel',
                alignment: 'center',
                fontSize: 7,
                color: '#9ca3af',
                margin: [0, 2, 0, 0],
              },
            ],
          },
        ],
      },
    ],

    styles: {
      companyName: { fontSize: 13, bold: true, color: '#111827' },
      companyInfo: { fontSize: 8, color: '#6b7280' },
      docTitle: { fontSize: 20, bold: true, color: '#111827' },
      docNumber: { fontSize: 10, color: '#6b7280', margin: [0, 4, 0, 0] },
      label: { fontSize: 9, color: '#6b7280' },
      value: { fontSize: 10, color: '#111827' },
      tableHeader: {
        fontSize: 8,
        bold: true,
        color: '#ffffff',
        margin: [0, 5, 0, 5],
      },
    },

    defaultStyle: {
      font: 'Helvetica',
    },
  };
}
