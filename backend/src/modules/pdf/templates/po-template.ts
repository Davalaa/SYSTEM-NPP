import type {
  TDocumentDefinitions,
  TableCell,
  TableLayout,
} from 'pdfmake/interfaces';

interface POItem {
  product: { name: string; code: string; unit: string };
  quantity: number;
  price: number;
  discount: number;
  total: number;
}

interface PurchaseOrderData {
  purchaseOrderNo: string;
  createdAt: Date;
  status: string;
  vendor: { name: string; address: string | null; phone: string | null };
  buyer: { name: string } | null;
  purchaseRequest: { requestNo: string } | null;
  items: POItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  note: string | null;
}

function formatRupiah(value: number): string {
  return (
    'Rp ' +
    Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })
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
  DRAFT: { text: 'DRAFT', color: '#6b7280' },
  ORDERED: { text: 'DIPESAN', color: '#2563eb' },
  RECEIVED: { text: 'DITERIMA', color: '#16a34a' },
  CANCELLED: { text: 'DIBATALKAN', color: '#dc2626' },
};

export function buildPurchaseOrderPdf(
  po: PurchaseOrderData,
): TDocumentDefinitions {
  // ✅ FIX PENTING: HARUS TableCell[][]
  const itemRows: TableCell[][] = po.items.map((item, index) => [
    { text: String(index + 1), alignment: 'center' as const },
    { text: `${item.product.name}\n${item.product.code}`, fontSize: 9 },
    {
      text: `${item.quantity} ${item.product.unit}`,
      alignment: 'center' as const,
    },
    { text: formatRupiah(item.price), alignment: 'right' as const },
    { text: `${item.discount}%`, alignment: 'center' as const },
    { text: formatRupiah(item.total), alignment: 'right' as const },
  ]);

  const status = statusLabel[po.status] ?? statusLabel.DRAFT;

  return {
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],

    content: [
      {
        columns: [
          {
            width: '*',
            stack: [
              { text: 'PT NPP DISTRIBUSI', style: 'companyName' },
              { text: 'Bekasi, Jawa Barat', style: 'companyInfo' },
              { text: 'Telp: (021) 0000-0000', style: 'companyInfo' },
            ],
          },
          {
            width: 'auto',
            stack: [
              {
                text: 'PURCHASE ORDER',
                style: 'docTitle',
                alignment: 'right' as const,
              },
              {
                text: po.purchaseOrderNo,
                style: 'docNumber',
                alignment: 'right' as const,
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
        margin: [0, 20, 0, 0],
        table: {
          headerRows: 1,
          widths: [25, '*', 60, 70, 40, 80],
          body: [
            [
              { text: 'No', style: 'tableHeader' },
              { text: 'Produk', style: 'tableHeader' },
              {
                text: 'Qty',
                style: 'tableHeader',
                alignment: 'center' as const,
              },
              {
                text: 'Harga',
                style: 'tableHeader',
                alignment: 'right' as const,
              },
              {
                text: 'Disc',
                style: 'tableHeader',
                alignment: 'center' as const,
              },
              {
                text: 'Subtotal',
                style: 'tableHeader',
                alignment: 'right' as const,
              },
            ],
            ...itemRows,
          ],
        },
        layout: {
          fillColor: (rowIndex: number) =>
            rowIndex === 0 ? '#1f2937' : rowIndex % 2 === 0 ? '#f9fafb' : null,
          hLineWidth: () => 0.5,
          vLineWidth: () => 0,
          hLineColor: () => '#e5e7eb',
        },
      },

      {
        margin: [0, 10, 0, 0],
        columns: [
          { width: '*', text: '' },
          {
            width: 220,
            table: {
              widths: ['*', 100],
              body: [
                [
                  { text: 'Subtotal' },
                  {
                    text: formatRupiah(po.subtotal),
                    alignment: 'right' as const,
                  },
                ],
                [
                  { text: 'Diskon' },
                  {
                    text: '- ' + formatRupiah(po.discount),
                    alignment: 'right' as const,
                  },
                ],
                [
                  { text: 'PPN' },
                  { text: formatRupiah(po.tax), alignment: 'right' as const },
                ],
                [
                  { text: 'TOTAL', bold: true },
                  {
                    text: formatRupiah(po.grandTotal),
                    alignment: 'right' as const,
                    bold: true,
                  },
                ],
              ],
            },
            layout: 'noBorders',
          },
        ],
      },

      ...(po.note
        ? [
            {
              margin: [0, 20, 0, 0] as [number, number, number, number],
              text: [{ text: 'Catatan: ', bold: true }, po.note],
              fontSize: 9,
            },
          ]
        : []),

      {
        margin: [0, 40, 0, 0],
        text: 'Mohon konfirmasi penerimaan pesanan ini.',
        fontSize: 8,
        color: '#9ca3af',
        alignment: 'center' as const,
      },
    ],

    styles: {
      companyName: { fontSize: 14, bold: true },
      companyInfo: { fontSize: 9 },
      docTitle: { fontSize: 20, bold: true },
      docNumber: { fontSize: 10 },
      tableHeader: { fontSize: 9, bold: true, color: '#ffffff' },
    },

    defaultStyle: {
      font: 'Helvetica',
    },
  };
}
