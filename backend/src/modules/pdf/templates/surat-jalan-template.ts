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

// Khusus kolom ED di tabel item — tahun 2 digit (27, bukan 2027), samain
// kaya format ED di Invoice.
function formatDateYY(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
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

    // Nama Item/Batch kadang wrap 2-3 baris — sel lain yang cuma 1 baris
    // dikasih margin-top biar kelihatan center vertikal.
    const vCenter: [number, number, number, number] = [0, 6, 0, 0];

    return [
      { text: String(index + 1), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: item.product.code, fontSize: PDF_FONT.tableCell, alignment: 'center', margin: vCenter },
      { text: item.product.name, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: String(Number(item.quantity)), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: displayUnit, alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      {
        text: item.expiryDate ? formatDateYY(item.expiryDate) : '-',
        alignment: 'center',
        fontSize: PDF_FONT.tableCell,
        margin: vCenter,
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
      ...buildFakturHeader(info, 'SURAT JALAN', rightRows, [], 15),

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
          fillColor: (rowIndex: number) => (rowIndex === 0 ? null : rowIndex % 2 === 0 ? '#f9fafb' : null),
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => '#000000',
          vLineColor: () => '#000000',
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
              ...(info.signatoryName
                ? [
                    {
                      text: info.signatoryName,
                      alignment: 'center' as const,
                      fontSize: PDF_FONT.signature,
                      bold: true,
                      decoration: 'underline' as const,
                    },
                    ...(info.signatoryTitle
                      ? [
                          {
                            text: info.signatoryTitle,
                            alignment: 'center' as const,
                            fontSize: PDF_FONT.caption,
                            margin: [0, 3, 0, 0] as [number, number, number, number],
                          },
                        ]
                      : []),
                  ]
                : [
                    {
                      text: '(________________________)',
                      alignment: 'center' as const,
                      fontSize: PDF_FONT.signature,
                    },
                    {
                      text: info.companyName,
                      alignment: 'center' as const,
                      fontSize: PDF_FONT.caption,
                      color: '#000000',
                      margin: [0, 2, 0, 0] as [number, number, number, number],
                    },
                  ]),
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
                color: '#000000',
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
        color: '#111827',
        margin: [0, 5, 0, 5],
      },
    },

    defaultStyle: {
      font: 'Helvetica',
      fontSize: PDF_FONT.body,
    },
  };
}
