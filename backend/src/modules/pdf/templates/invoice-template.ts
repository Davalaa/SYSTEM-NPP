import type {
  Content,
  TDocumentDefinitions,
  TableCell,
} from 'pdfmake/interfaces';
import { terbilang } from '../terbilang';
import {
  buildCompanyHeader,
  CompanyInfo,
  FALLBACK_COMPANY,
} from './company-header';

interface InvoiceItem {
  product: { name: string; code: string; unit: string };
  unit?: string | null;
  quantity: number;
  price: number;
  discount: number;
  taxRate?: number | null;
  taxAmount?: number | null;
  expiryDate?: Date | string | null;
  batchNumber?: string | null;
  total: number;
}

interface InvoiceData {
  invoiceNo: string;
  createdAt: Date;
  invoiceDate?: Date;
  dueDate: Date | null;
  status: string;
  customer: {
    name: string;
    address: string | null;
    phone: string | null;
  };
  salesOrder: {
    salesOrderNo: string;
    items: InvoiceItem[];
  };
  items?: InvoiceItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  note: string | null;
}

function formatRupiah(value: number): string {
  return (
    'Rp ' +
    Number(value || 0).toLocaleString('id-ID', {
      maximumFractionDigits: 0,
    })
  );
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

export function buildInvoicePdf(
  invoice: InvoiceData,
  company?: CompanyInfo | null,
): TDocumentDefinitions {
  const info = company ?? FALLBACK_COMPANY;

  // Pakai snapshot item invoice; invoice lama tanpa snapshot memakai item SO
  const items =
    invoice.items && invoice.items.length > 0
      ? invoice.items
      : invoice.salesOrder.items;

  // Tabel: NO | KD ITEM | NAMA ITEM | JUMLAH | SATUAN | HARGA | ED & BATCH | PPN | SUBTOTAL
  const itemRows: TableCell[][] = items.map((item, index) => {
    const displayUnit =
      item.unit && item.unit.trim() !== '' ? item.unit : item.product.unit;
    const taxRateVal = Number(item.taxRate ?? 0);
    const taxAmountVal = Number(item.taxAmount ?? 0);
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
      { text: formatRupiah(Number(item.price)), alignment: 'right' },
      { text: edBatch || '-', fontSize: 8, alignment: 'center' },
      {
        text:
          taxRateVal > 0
            ? `${taxRateVal}%\n${formatRupiah(taxAmountVal)}`
            : '-',
        alignment: 'center',
        fontSize: 8,
      },
      { text: formatRupiah(Number(item.total)), alignment: 'right' },
    ];
  });

  const totalItemTax = items.reduce(
    (sum, item) => sum + Number(item.taxAmount ?? 0),
    0,
  );

  const noteContent: Content[] = invoice.note
    ? [
        {
          margin: [0, 14, 0, 0],
          text: [{ text: 'Catatan: ', bold: true }, { text: invoice.note }],
          fontSize: 9,
        },
      ]
    : [];

  const bankContent: Content[] =
    info.bankName || info.bankAccountNo
      ? [
          {
            margin: [0, 14, 0, 0],
            stack: [
              { text: 'Pembayaran ditransfer ke:', style: 'label' },
              {
                text: [
                  { text: `${info.bankName ?? ''} `, bold: true },
                  { text: info.bankAccountNo ?? '', bold: true },
                  {
                    text: info.bankAccountName
                      ? `  a.n. ${info.bankAccountName}`
                      : '',
                  },
                ],
                fontSize: 10,
                margin: [0, 2, 0, 0],
              },
            ],
          },
        ]
      : [];

  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [40, 40, 40, 40],

    content: [
      // Kop surat: logo, alamat, no HP, no izin legal
      ...buildCompanyHeader(info, 'INVOICE', invoice.invoiceNo),

      {
        columns: [
          {
            width: '50%',
            stack: [
              {
                text: 'Ditagihkan Kepada:',
                style: 'label',
                margin: [0, 12, 0, 4],
              },
              { text: invoice.customer.name, style: 'value', bold: true },
              { text: invoice.customer.address ?? '-', style: 'value' },
              { text: invoice.customer.phone ?? '-', style: 'value' },
            ],
          },
          {
            width: '50%',
            stack: [
              {
                columns: [
                  { text: 'Tanggal Invoice', style: 'label', width: 110 },
                  { text: formatDate(invoice.createdAt), style: 'value' },
                ],
                margin: [0, 12, 0, 2],
              },
              {
                columns: [
                  { text: 'Jatuh Tempo', style: 'label', width: 110 },
                  { text: formatDate(invoice.dueDate), style: 'value' },
                ],
                margin: [0, 0, 0, 2],
              },
              {
                columns: [
                  { text: 'No. Sales Order', style: 'label', width: 110 },
                  { text: invoice.salesOrder.salesOrderNo, style: 'value' },
                ],
                margin: [0, 0, 0, 2],
              },
              {
                columns: [
                  { text: 'Status', style: 'label', width: 110 },
                  {
                    text:
                      invoice.status === 'PAID'
                        ? 'LUNAS'
                        : invoice.status === 'PARTIAL'
                          ? 'DIBAYAR SEBAGIAN'
                          : invoice.status === 'CANCELLED'
                            ? 'DIBATALKAN'
                            : 'BELUM LUNAS',
                    style: 'value',
                    bold: true,
                    color:
                      invoice.status === 'PAID'
                        ? '#16a34a'
                        : invoice.status === 'PARTIAL'
                          ? '#2563eb'
                          : invoice.status === 'CANCELLED'
                            ? '#6b7280'
                            : '#ca8a04',
                  },
                ],
                margin: [0, 0, 0, 2],
              },
            ],
          },
        ],
      },

      // Tabel item: NO | KD ITEM | NAMA ITEM | JUMLAH | SATUAN | HARGA | ED & BATCH | PPN | SUBTOTAL
      {
        margin: [0, 16, 0, 0],
        table: {
          headerRows: 1,
          widths: [18, 55, '*', 35, 42, 70, 70, 55, 78],
          body: [
            [
              { text: 'No', style: 'tableHeader', alignment: 'center' },
              { text: 'Kd Item', style: 'tableHeader', alignment: 'center' },
              { text: 'Nama Item', style: 'tableHeader' },
              { text: 'Jumlah', style: 'tableHeader', alignment: 'center' },
              { text: 'Satuan', style: 'tableHeader', alignment: 'center' },
              { text: 'Harga', style: 'tableHeader', alignment: 'right' },
              {
                text: 'ED & Batch',
                style: 'tableHeader',
                alignment: 'center',
              },
              { text: 'PPN', style: 'tableHeader', alignment: 'center' },
              { text: 'Subtotal', style: 'tableHeader', alignment: 'right' },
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

      {
        margin: [0, 10, 0, 0],
        columns: [
          {
            width: '*',
            stack: [
              // Terbilang dari total semua item
              {
                margin: [0, 4, 30, 0],
                table: {
                  widths: ['*'],
                  body: [
                    [
                      {
                        text: [
                          { text: 'Terbilang: ', bold: true, italics: true },
                          {
                            text: `${terbilang(Number(invoice.grandTotal))}`,
                            italics: true,
                          },
                        ],
                        fontSize: 9,
                        margin: [6, 6, 6, 6],
                      },
                    ],
                  ],
                },
                layout: {
                  hLineWidth: () => 0.5,
                  vLineWidth: () => 0.5,
                  hLineColor: () => '#d1d5db',
                  vLineColor: () => '#d1d5db',
                },
              },
              ...bankContent,
              ...noteContent,
            ],
          },
          {
            width: 230,
            table: {
              widths: ['*', 110],
              body: [
                [
                  { text: 'Subtotal', style: 'summaryLabel' },
                  {
                    text: formatRupiah(Number(invoice.subtotal)),
                    style: 'summaryValue',
                    alignment: 'right',
                  },
                ],
                [
                  { text: 'Diskon', style: 'summaryLabel' },
                  {
                    text: '- ' + formatRupiah(Number(invoice.discount)),
                    style: 'summaryValue',
                    alignment: 'right',
                  },
                ],
                [
                  { text: 'PPN', style: 'summaryLabel' },
                  {
                    text: formatRupiah(
                      totalItemTax > 0 ? totalItemTax : Number(invoice.tax),
                    ),
                    style: 'summaryValue',
                    alignment: 'right',
                  },
                ],
                [
                  { text: 'TOTAL', style: 'summaryLabelBold' },
                  {
                    text: formatRupiah(Number(invoice.grandTotal)),
                    style: 'summaryValueBold',
                    alignment: 'right',
                  },
                ],
              ],
            },
            layout: 'noBorders',
          },
        ],
      },

      // Tanda tangan: Hormat Kami & Penerima
      {
        margin: [0, 30, 0, 0],
        columns: [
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
          { width: '30%', text: '' },
          {
            width: '*',
            stack: [
              { text: 'Hormat Kami,', alignment: 'center', fontSize: 10 },
              {
                text: `\n\n\n(________________________)`,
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
        ],
      },

      {
        margin: [0, 24, 0, 0],
        text: 'Dokumen ini dibuat secara otomatis oleh sistem NPP Business Operating System.',
        fontSize: 8,
        color: '#9ca3af',
        alignment: 'center',
      },
    ],

    styles: {
      companyName: {
        fontSize: 13,
        bold: true,
        color: '#111827',
      },
      companyInfo: {
        fontSize: 8,
        color: '#6b7280',
      },
      docTitle: {
        fontSize: 20,
        bold: true,
        color: '#111827',
      },
      docNumber: {
        fontSize: 10,
        color: '#6b7280',
        margin: [0, 4, 0, 0],
      },
      label: {
        fontSize: 9,
        color: '#6b7280',
      },
      value: {
        fontSize: 10,
        color: '#111827',
      },
      tableHeader: {
        fontSize: 8,
        bold: true,
        color: '#ffffff',
        margin: [0, 5, 0, 5],
      },
      summaryLabel: {
        fontSize: 9,
        color: '#6b7280',
      },
      summaryValue: {
        fontSize: 9,
        color: '#111827',
      },
      summaryLabelBold: {
        fontSize: 11,
        bold: true,
        color: '#111827',
      },
      summaryValueBold: {
        fontSize: 11,
        bold: true,
        color: '#111827',
      },
    },

    defaultStyle: {
      font: 'Helvetica',
    },
  };
}
