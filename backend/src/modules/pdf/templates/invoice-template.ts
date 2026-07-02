import type {
  Content,
  TDocumentDefinitions,
  TableCell,
} from 'pdfmake/interfaces';

interface InvoiceItem {
  product: { name: string; code: string; unit: string };
  quantity: number;
  price: number;
  discount: number;
  total: number;
}

interface InvoiceData {
  invoiceNo: string;
  createdAt: Date;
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

export function buildInvoicePdf(invoice: InvoiceData): TDocumentDefinitions {
  const itemRows: TableCell[][] = invoice.salesOrder.items.map(
    (item, index) => [
      {
        text: String(index + 1),
        alignment: 'center',
      },
      {
        text: `${item.product.name}\n${item.product.code}`,
        fontSize: 9,
      },
      {
        text: `${Number(item.quantity)} ${item.product.unit}`,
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
        text: formatRupiah(Number(item.total)),
        alignment: 'right',
      },
    ],
  );

  const noteContent: Content[] = invoice.note
    ? [
        {
          margin: [0, 20, 0, 0],
          text: [{ text: 'Catatan: ', bold: true }, { text: invoice.note }],
          fontSize: 9,
        },
      ]
    : [];

  return {
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],

    content: [
      {
        columns: [
          {
            width: '*',
            stack: [
              {
                text: 'PT NPP DISTRIBUSI',
                style: 'companyName',
              },
              {
                text: 'Bekasi, Jawa Barat',
                style: 'companyInfo',
              },
              {
                text: 'Telp: (021) 0000-0000',
                style: 'companyInfo',
              },
            ],
          },
          {
            width: 'auto',
            stack: [
              {
                text: 'INVOICE',
                style: 'docTitle',
                alignment: 'right',
              },
              {
                text: invoice.invoiceNo,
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
                text: 'Ditagihkan Kepada:',
                style: 'label',
                margin: [0, 15, 0, 4],
              },
              {
                text: invoice.customer.name,
                style: 'value',
                bold: true,
              },
              {
                text: invoice.customer.address ?? '-',
                style: 'value',
              },
              {
                text: invoice.customer.phone ?? '-',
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
                    text: 'Tanggal Invoice',
                    style: 'label',
                    width: 110,
                  },
                  {
                    text: formatDate(invoice.createdAt),
                    style: 'value',
                  },
                ],
                margin: [0, 15, 0, 2],
              },
              {
                columns: [
                  {
                    text: 'Jatuh Tempo',
                    style: 'label',
                    width: 110,
                  },
                  {
                    text: formatDate(invoice.dueDate),
                    style: 'value',
                  },
                ],
                margin: [0, 0, 0, 2],
              },
              {
                columns: [
                  {
                    text: 'No. Sales Order',
                    style: 'label',
                    width: 110,
                  },
                  {
                    text: invoice.salesOrder.salesOrderNo,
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
                    text:
                      invoice.status === 'PAID'
                        ? 'LUNAS'
                        : invoice.status === 'CANCELLED'
                          ? 'DIBATALKAN'
                          : 'BELUM LUNAS',
                    style: 'value',
                    bold: true,
                    color:
                      invoice.status === 'PAID'
                        ? '#16a34a'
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

      {
        margin: [0, 20, 0, 0],
        table: {
          headerRows: 1,
          widths: [25, '*', 60, 70, 40, 80],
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
                text: 'Subtotal',
                style: 'tableHeader',
                alignment: 'right',
              },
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
            text: '',
          },
          {
            width: 220,
            table: {
              widths: ['*', 100],
              body: [
                [
                  {
                    text: 'Subtotal',
                    style: 'summaryLabel',
                  },
                  {
                    text: formatRupiah(invoice.subtotal),
                    style: 'summaryValue',
                    alignment: 'right',
                  },
                ],
                [
                  {
                    text: 'Diskon',
                    style: 'summaryLabel',
                  },
                  {
                    text: '- ' + formatRupiah(invoice.discount),
                    style: 'summaryValue',
                    alignment: 'right',
                  },
                ],
                [
                  {
                    text: 'PPN',
                    style: 'summaryLabel',
                  },
                  {
                    text: `${invoice.tax}%`,
                    style: 'summaryValue',
                    alignment: 'right',
                  },
                ],
                [
                  {
                    text: 'TOTAL',
                    style: 'summaryLabelBold',
                  },
                  {
                    text: formatRupiah(invoice.grandTotal),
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

      ...noteContent,

      {
        margin: [0, 40, 0, 0],
        text: 'Dokumen ini dibuat secara otomatis oleh sistem NPP Business Operating System.',
        fontSize: 8,
        color: '#9ca3af',
        alignment: 'center',
      },
    ],

    styles: {
      companyName: {
        fontSize: 14,
        bold: true,
        color: '#111827',
      },
      companyInfo: {
        fontSize: 9,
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
        fontSize: 9,
        bold: true,
        color: '#ffffff',
        margin: [0, 6, 0, 6],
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
