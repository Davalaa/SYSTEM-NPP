import type {
  TDocumentDefinitions,
  TableCell,
  TableLayout,
} from 'pdfmake/interfaces';
import { NPP_LOGO_BASE64 } from './npp-logo';

interface QuotationItem {
  product: {
    name: string;
    code: string;
    unit: string;
  };
  unit: string;
  quantity: number;
  price: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

interface QuotationData {
  quotationNo: string;
  createdAt: Date;
  validUntil: Date | null;
  status: string;
  customer: {
    name: string;
    address: string | null;
    phone: string | null;
  };
  sales: {
    name: string;
  } | null;
  items: QuotationItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  note: string | null;
}

function formatRupiah(value: number): string {
  return (
    'Rp ' +
    Number(value).toLocaleString('id-ID', {
      maximumFractionDigits: 0,
    })
  );
}

function formatDate(date: Date | null): string {
  if (!date) return '-';

  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

const statusLabel: Record<string, { text: string; color: string }> = {
  DRAFT: {
    text: 'DRAFT',
    color: '#6b7280',
  },
  WAITING_APPROVAL: {
    text: 'MENUNGGU APPROVAL',
    color: '#ca8a04',
  },
  APPROVED: {
    text: 'DISETUJUI',
    color: '#16a34a',
  },
  REJECTED: {
    text: 'DITOLAK',
    color: '#dc2626',
  },
  CONVERTED: {
    text: 'DIKONVERSI KE SO',
    color: '#7c3aed',
  },
};

export function buildQuotationPdf(
  quotation: QuotationData,
): TDocumentDefinitions {
  // Gunakan unit override per item; fallback ke unit master produk
  const itemRows: TableCell[][] = quotation.items.map((item, index) => {
    const displayUnit =
      item.unit && item.unit.trim() !== '' ? item.unit : item.product.unit;
    const taxRateVal = Number(item.taxRate ?? 0);
    const taxAmountVal = Number(item.taxAmount ?? 0);

    return [
      {
        text: String(index + 1),
        alignment: 'center',
      },
      {
        text: `${item.product.name}\n${item.product.code}`,
        fontSize: 9,
      },
      {
        text: String(Number(item.quantity)),
        alignment: 'center',
      },
      {
        text: displayUnit,
        alignment: 'center',
      },
      {
        text: formatRupiah(Number(item.price)),
        alignment: 'right',
      },
      {
        text: `${Number(item.discount)}%`,
        alignment: 'center',
      },
      {
        text:
          taxRateVal > 0
            ? `${taxRateVal}%\n${formatRupiah(taxAmountVal)}`
            : '-',
        alignment: 'center',
        fontSize: 8,
      },
      {
        text: formatRupiah(Number(item.total)),
        alignment: 'right',
      },
    ];
  });

  const itemTableLayout: TableLayout = {
    fillColor: (rowIndex: number) =>
      rowIndex === 0 ? '#1f2937' : rowIndex % 2 === 0 ? '#f9fafb' : null,
    hLineWidth: () => 0.5,
    vLineWidth: () => 0,
    hLineColor: () => '#e5e7eb',
  };

  const status = statusLabel[quotation.status] ?? statusLabel.DRAFT;

  // Hitung total PPN item
  const totalItemTax = quotation.items.reduce(
    (sum, item) => sum + Number(item.taxAmount ?? 0),
    0,
  );
  const afterDiscount = Number(quotation.subtotal) - Number(quotation.discount);
  const globalTaxAmount = afterDiscount * (Number(quotation.tax) / 100);

  return {
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],

    content: [
      // Header: Logo + Info Perusahaan | Judul Dokumen
      {
        columns: [
          {
            width: 60,
            image: NPP_LOGO_BASE64,
            fit: [55, 55],
            margin: [0, 0, 10, 0],
          },
          {
            width: '*',
            stack: [
              {
                text: 'PT. NUSA PHARMA PERSADA',
                style: 'companyName',
              },
              {
                text: 'Bekasi, Jawa Barat | Telp: (021) 0000-0000',
                style: 'companyInfo',
              },
              {
                text: 'NPWP: 01.234.567.8-051.000  |  NIB: 1234567890123',
                style: 'companyInfo',
              },
              {
                text: 'Email: info@nusapharmapersada.co.id',
                style: 'companyInfo',
              },
            ],
          },
          {
            width: 'auto',
            stack: [
              {
                text: 'QUOTATION',
                style: 'docTitle',
                alignment: 'right',
              },
              {
                text: quotation.quotationNo,
                style: 'docNumber',
                alignment: 'right',
              },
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

      {
        columns: [
          {
            width: '50%',
            stack: [
              {
                text: 'Kepada:',
                style: 'label',
                margin: [0, 15, 0, 4],
              },
              {
                text: quotation.customer.name,
                style: 'value',
                bold: true,
              },
              {
                text: quotation.customer.address ?? '-',
                style: 'value',
              },
              {
                text: quotation.customer.phone ?? '-',
                style: 'value',
              },
            ],
          },
          {
            width: '50%',
            stack: [
              {
                columns: [
                  {
                    text: 'Tanggal',
                    style: 'label',
                    width: 110,
                  },
                  {
                    text: formatDate(quotation.createdAt),
                    style: 'value',
                  },
                ],
                margin: [0, 15, 0, 2],
              },
              {
                columns: [
                  {
                    text: 'Berlaku Sampai',
                    style: 'label',
                    width: 110,
                  },
                  {
                    text: formatDate(quotation.validUntil),
                    style: 'value',
                  },
                ],
                margin: [0, 0, 0, 2],
              },
              {
                columns: [
                  {
                    text: 'Sales',
                    style: 'label',
                    width: 110,
                  },
                  {
                    text: quotation.sales?.name ?? '-',
                    style: 'value',
                  },
                ],
                margin: [0, 0, 0, 2],
              },
              {
                columns: [
                  {
                    text: 'Status',
                    style: 'label',
                    width: 110,
                  },
                  {
                    text: status.text,
                    style: 'value',
                    bold: true,
                    color: status.color,
                  },
                ],
                margin: [0, 0, 0, 2],
              },
            ],
          },
        ],
      },

      // Tabel Item: No | Produk | Qty | Satuan | Harga | Disc | PPN | Subtotal
      {
        margin: [0, 20, 0, 0],
        table: {
          headerRows: 1,
          widths: [18, '*', 28, 38, 60, 28, 50, 65],
          body: [
            [
              {
                text: 'No',
                style: 'tableHeader',
                alignment: 'center',
              },
              {
                text: 'Produk',
                style: 'tableHeader',
              },
              {
                text: 'Qty',
                style: 'tableHeader',
                alignment: 'center',
              },
              {
                text: 'Satuan',
                style: 'tableHeader',
                alignment: 'center',
              },
              {
                text: 'Harga',
                style: 'tableHeader',
                alignment: 'right',
              },
              {
                text: 'Disc',
                style: 'tableHeader',
                alignment: 'center',
              },
              {
                text: 'PPN',
                style: 'tableHeader',
                alignment: 'center',
              },
              {
                text: 'Subtotal',
                style: 'tableHeader',
                alignment: 'right',
              },
            ],
            ...itemRows,
          ],
        },
        layout: itemTableLayout,
      },

      // Ringkasan Total
      {
        margin: [0, 10, 0, 0],
        columns: [
          {
            width: '*',
            text: '',
          },
          {
            width: 240,
            table: {
              widths: ['*', 110],
              body: [
                [
                  {
                    text: 'Subtotal',
                    style: 'summaryLabel',
                  },
                  {
                    text: formatRupiah(quotation.subtotal),
                    style: 'summaryValue',
                    alignment: 'right',
                  },
                ],
                [
                  {
                    text: 'Diskon Global',
                    style: 'summaryLabel',
                  },
                  {
                    text: '- ' + formatRupiah(quotation.discount),
                    style: 'summaryValue',
                    alignment: 'right',
                  },
                ],
                ...(totalItemTax > 0
                  ? [
                      [
                        {
                          text: 'PPN Item',
                          style: 'summaryLabel',
                        },
                        {
                          text: formatRupiah(totalItemTax),
                          style: 'summaryValue',
                          alignment: 'right' as const,
                        },
                      ],
                    ]
                  : []),
                ...(Number(quotation.tax) > 0
                  ? [
                      [
                        {
                          text: `PPN Global (${quotation.tax}%)`,
                          style: 'summaryLabel',
                        },
                        {
                          text: formatRupiah(globalTaxAmount),
                          style: 'summaryValue',
                          alignment: 'right' as const,
                        },
                      ],
                    ]
                  : []),
                [
                  {
                    text: 'TOTAL',
                    style: 'summaryLabelBold',
                  },
                  {
                    text: formatRupiah(quotation.grandTotal),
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

      ...(quotation.note
        ? [
            {
              margin: [0, 20, 0, 0] as [number, number, number, number],
              text: [
                {
                  text: 'Catatan: ',
                  bold: true,
                },
                quotation.note,
              ],
              fontSize: 9,
            },
          ]
        : []),

      {
        margin: [0, 40, 0, 0],
        text: 'Penawaran ini berlaku sampai dengan tanggal yang tercantum di atas. Dokumen ini dibuat secara otomatis oleh sistem NPP Business Operating System.',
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
