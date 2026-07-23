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
  expiryDate?: Date | string | null;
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

// Khusus kolom ED di tabel item — tahun 2 digit (27, bukan 2027), samain
// kaya format ED di Invoice. Bill Date/Jatuh Tempo/Paid At tetap pakai
// formatDate() di atas (nama bulan penuh), tidak ikut berubah.
function formatDateYY(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
}

export function buildVendorBillPdf(bill: VendorBillData): TDocumentDefinitions {
  const items =
    bill.items && bill.items.length > 0
      ? bill.items
      : bill.purchaseOrder?.items || [];
  // "Produk / Deskripsi" selalu 2 baris (nama + kode dipaksa newline) —
  // sel lain yang cuma 1 baris dikasih margin-top biar kelihatan center
  // vertikal, bukan nempel di atas baris.
  const vCenter: [number, number, number, number] = [0, 6, 0, 0];
  const itemRows: TableCell[][] = items.map((item, index) => [
    {
      text: String(index + 1),
      alignment: 'center',
      margin: vCenter,
    },
    {
      text: `${item.product.name}\n${item.product.code}`,
      fontSize: 9,
    },
    {
      text: item.batchNumber || '-',
      alignment: 'center',
      fontSize: 9,
      margin: vCenter,
    },
    {
      text: formatDateYY(item.expiryDate),
      alignment: 'center',
      fontSize: 9,
      margin: vCenter,
    },
    {
      text: `${Number(item.quantity)} ${item.product.unit}`,
      alignment: 'center',
      margin: vCenter,
    },
    {
      text: formatRupiah(Number(item.price)),
      alignment: 'center',
      margin: vCenter,
    },
    {
      text: `${Number(item.discount)}%`,
      alignment: 'center',
      margin: vCenter,
    },
    {
      text: formatRupiah(Number(item.total)),
      alignment: 'center',
      margin: vCenter,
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
                color: '#000000',
              },
              {
                text: 'VENDOR BILL / BUKTI TAGIHAN',
                fontSize: 10,
                color: '#000000',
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
                color: '#000000',
                margin: [0, 0, 0, 6],
              },
              {
                text: bill.vendor.name,
                fontSize: 12,
                bold: true,
                margin: [0, 0, 0, 7],
              },
              bill.vendor.address
                ? { text: bill.vendor.address, fontSize: 9, color: '#000000', margin: [0, 0, 0, 6] }
                : { text: '-' },
              bill.vendor.phone
                ? {
                  text: `Telp: ${bill.vendor.phone}`,
                  fontSize: 9,
                  color: '#000000',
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
                    color: '#000000',
                  },
                  {
                    width: '*',
                    text: bill.purchaseOrder?.purchaseOrderNo || '-',
                    fontSize: 9,
                    bold: true,
                  },
                ],
                margin: [0, 0, 0, 6],
              },
              {
                columns: [
                  {
                    width: 110,
                    text: 'Tanggal Tagihan:',
                    fontSize: 9,
                    color: '#000000',
                  },
                  {
                    width: '*',
                    text: formatDate(bill.billDate || bill.createdAt),
                    fontSize: 9,
                  },
                ],
                margin: [0, 0, 0, 6],
              },
              {
                columns: [
                  {
                    width: 110,
                    text: 'Jatuh Tempo:',
                    fontSize: 9,
                    color: '#000000',
                  },
                  { width: '*', text: formatDate(bill.dueDate), fontSize: 9 },
                ],
                margin: [0, 0, 0, 6],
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
                alignment: 'center',
              },
              { text: 'Disc', style: 'tableHeader', alignment: 'center' },
              { text: 'Total', style: 'tableHeader', alignment: 'center' },
            ],
            ...itemRows,
          ],
        },
        layout: {
          hLineWidth: (i, node) =>
            i === 0 || i === 1 || i === node.table.body.length ? 1.5 : 0.8,
          vLineWidth: () => 0.8,
          hLineColor: () => '#000000',
          vLineColor: () => '#000000',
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
                  { text: 'Subtotal', fontSize: 9, color: '#000000' },
                  {
                    text: formatRupiah(Number(bill.subtotal)),
                    alignment: 'right',
                    fontSize: 9,
                  },
                ],
                [
                  { text: 'Diskon', fontSize: 9, color: '#000000' },
                  {
                    text: formatRupiah(Number(bill.discount)),
                    alignment: 'right',
                    fontSize: 9,
                  },
                ],
                [
                  { text: 'PPN', fontSize: 9, color: '#000000' },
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
        color: '#000000',
      },
    },
  };
}
