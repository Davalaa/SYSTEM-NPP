import type {
  Content,
  TDocumentDefinitions,
  TableCell,
} from 'pdfmake/interfaces';

interface VendorBillItem {
  product: { name: string; code: string; unit: string };
  quantity: number;
  price: number;
  discount: number;
  total: number;
  batchNumber?: string | null;
  expirationDate?: Date | string | null;
}

interface VendorBillData {
  vendorBillNo: string;
  createdAt: Date;
  billDate?: Date;
  dueDate: Date | null;
  paidAt?: Date | null;
  status: string;
  vendor: {
    name: string;
    code?: string;
    address?: string | null;
    phone?: string | null;
  };
  purchaseOrder: {
    purchaseOrderNo: string;
    items: VendorBillItem[];
  } | null;
  items?: VendorBillItem[];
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

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '-';

  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function buildVendorBillPdf(bill: VendorBillData): TDocumentDefinitions {
  const items =
    bill.items && bill.items.length > 0
      ? bill.items
      : bill.purchaseOrder?.items || [];
  const itemRows: TableCell[][] = items.map((item, index) => [
    {
      text: String(index + 1),
      alignment: 'center',
    },
    {
      text: `${item.product.name}\n${item.product.code}`,
      fontSize: 9,
    },
    {
      text: item.batchNumber || '-',
      alignment: 'center',
      fontSize: 9,
    },
    {
      text: formatDate(item.expirationDate),
      alignment: 'center',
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
  ]);

  const noteContent: Content[] = bill.note
    ? [
      {
        margin: [0, 20, 0, 0],
        text: [{ text: 'Catatan: ', bold: true }, { text: bill.note }],
        fontSize: 9,
      },
    ]
    : [];

  const statusLabel =
    bill.status === 'PAID'
      ? 'LUNAS (PAID)'
      : bill.status === 'CANCELLED'
        ? 'DIBATALKAN'
        : 'BELUM DIBAYAR (UNPAID)';

  return {
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],
    defaultStyle: {
      font: 'Helvetica',
      fontSize: 10,
    },

    content: [
      // Header
      {
        columns: [
          {
            width: '*',
            stack: [
              {
                text: 'INVOICE PEMBAYARAN VENDOR',
                fontSize: 18,
                bold: true,
                color: '#1a56db',
              },
              {
                text: 'VENDOR BILL / BUKTI TAGIHAN',
                fontSize: 10,
                color: '#6b7280',
                margin: [0, 2, 0, 0],
              },
            ],
          },
          {
            width: 'auto',
            stack: [
              {
                text: bill.vendorBillNo,
                fontSize: 14,
                bold: true,
                alignment: 'right',
              },
              {
                text: `Status: ${statusLabel}`,
                fontSize: 10,
                bold: true,
                color:
                  bill.status === 'PAID'
                    ? '#059669'
                    : bill.status === 'CANCELLED'
                      ? '#dc2626'
                      : '#d97706',
                alignment: 'right',
                margin: [0, 4, 0, 0],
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
            lineWidth: 1.5,
            lineColor: '#e5e7eb',
          },
        ],
        margin: [0, 0, 0, 15],
      },

      // Info box: Vendor & Bill Details
      {
        columns: [
          {
            width: '55%',
            stack: [
              {
                text: 'DIBAYARKAN KEPADA VENDOR:',
                fontSize: 8,
                bold: true,
                color: '#6b7280',
              },
              {
                text: bill.vendor.name,
                fontSize: 12,
                bold: true,
                margin: [0, 2, 0, 2],
              },
              bill.vendor.address
                ? { text: bill.vendor.address, fontSize: 9, color: '#374151' }
                : { text: '-' },
              bill.vendor.phone
                ? {
                  text: `Telp: ${bill.vendor.phone}`,
                  fontSize: 9,
                  color: '#374151',
                }
                : { text: '' },
            ],
          },
          {
            width: '45%',
            stack: [
              {
                columns: [
                  {
                    width: 110,
                    text: 'No. Purchase Order:',
                    fontSize: 9,
                    color: '#6b7280',
                  },
                  {
                    width: '*',
                    text: bill.purchaseOrder?.purchaseOrderNo || '-',
                    fontSize: 9,
                    bold: true,
                  },
                ],
                margin: [0, 0, 0, 4],
              },
              {
                columns: [
                  {
                    width: 110,
                    text: 'Tanggal Tagihan:',
                    fontSize: 9,
                    color: '#6b7280',
                  },
                  {
                    width: '*',
                    text: formatDate(bill.billDate || bill.createdAt),
                    fontSize: 9,
                  },
                ],
                margin: [0, 0, 0, 4],
              },
              {
                columns: [
                  {
                    width: 110,
                    text: 'Jatuh Tempo:',
                    fontSize: 9,
                    color: '#6b7280',
                  },
                  { width: '*', text: formatDate(bill.dueDate), fontSize: 9 },
                ],
                margin: [0, 0, 0, 4],
              },
              bill.paidAt
                ? {
                  columns: [
                    {
                      width: 110,
                      text: 'Tanggal Dibayar:',
                      fontSize: 9,
                      color: '#059669',
                      bold: true,
                    },
                    {
                      width: '*',
                      text: formatDate(bill.paidAt),
                      fontSize: 9,
                      color: '#059669',
                      bold: true,
                    },
                  ],
                }
                : { text: '' },
            ],
          },
        ],
        margin: [0, 0, 0, 20],
      },

      // Table Item
      {
        table: {
          headerRows: 1,
          // Lebar kolom: No, Produk, Batch, ED, Qty, Harga, Disc, Total
          widths: [22, '*', 55, 60, 45, 65, 35, 75],
          body: [
            [
              { text: 'No.', style: 'tableHeader', alignment: 'center' },
              { text: 'Produk / Deskripsi', style: 'tableHeader' },
              { text: 'Batch', style: 'tableHeader', alignment: 'center' },
              { text: 'ED', style: 'tableHeader', alignment: 'center' },
              { text: 'Qty', style: 'tableHeader', alignment: 'center' },
              {
                text: 'Harga Satuan',
                style: 'tableHeader',
                alignment: 'right',
              },
              { text: 'Disc', style: 'tableHeader', alignment: 'center' },
              { text: 'Total', style: 'tableHeader', alignment: 'right' },
            ],
            ...itemRows,
          ],
        },
        layout: {
          hLineWidth: (i, node) =>
            i === 0 || i === 1 || i === node.table.body.length ? 1 : 0.5,
          vLineWidth: () => 0,
          hLineColor: (i, node) =>
            i === 0 || i === 1 || i === node.table.body.length
              ? '#1f2937'
              : '#e5e7eb',
          paddingLeft: () => 6,
          paddingRight: () => 6,
          paddingTop: () => 6,
          paddingBottom: () => 6,
        },
      },

      ...noteContent,

      // Total Section
      {
        margin: [0, 20, 0, 0],
        columns: [
          { width: '*', text: '' },
          {
            width: 220,
            table: {
              widths: [100, '*'],
              body: [
                [
                  { text: 'Subtotal', fontSize: 9, color: '#4b5563' },
                  {
                    text: formatRupiah(Number(bill.subtotal)),
                    alignment: 'right',
                    fontSize: 9,
                  },
                ],
                [
                  { text: 'Diskon', fontSize: 9, color: '#4b5563' },
                  {
                    text: formatRupiah(Number(bill.discount)),
                    alignment: 'right',
                    fontSize: 9,
                  },
                ],
                [
                  { text: 'Pajak', fontSize: 9, color: '#4b5563' },
                  {
                    text: formatRupiah(Number(bill.tax)),
                    alignment: 'right',
                    fontSize: 9,
                  },
                ],
                [
                  {
                    text: 'Grand Total',
                    bold: true,
                    fontSize: 11,
                    color: '#111827',
                  },
                  {
                    text: formatRupiah(Number(bill.grandTotal)),
                    alignment: 'right',
                    bold: true,
                    fontSize: 11,
                    color: '#111827',
                  },
                ],
              ],
            },
            layout: 'noBorders',
          },
        ],
      },
    ],

    styles: {
      tableHeader: {
        bold: true,
        fontSize: 9,
        color: '#1f2937',
        fillColor: '#f3f4f6',
      },
    },
  };
}
