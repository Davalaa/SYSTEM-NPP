import type {
  TDocumentDefinitions,
  TableCell,
} from 'pdfmake/interfaces';
import {
  buildCompanyHeader,
  CompanyInfo,
  FALLBACK_COMPANY,
} from './company-header';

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
  orderDate?: Date;
  status: string;
  vendor: { name: string; address: string | null; phone: string | null };
  buyer: { name: string } | null;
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

function formatDate(date: Date | null | undefined): string {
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
  company?: CompanyInfo | null,
): TDocumentDefinitions {
  const info = company ?? FALLBACK_COMPANY;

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
      // Kop surat: logo, alamat, no HP, no izin legal (dari Pengaturan Perusahaan)
      ...buildCompanyHeader(info, 'PURCHASE ORDER', po.purchaseOrderNo),

      {
        columns: [
          {
            width: '50%',
            stack: [
              { text: 'Kepada Yth:', style: 'label', margin: [0, 15, 0, 4] },
              { text: po.vendor.name, style: 'value', bold: true },
              { text: po.vendor.address ?? '-', style: 'value' },
              { text: po.vendor.phone ?? '-', style: 'value' },
            ],
          },
          {
            width: '50%',
            stack: [
              {
                columns: [
                  { text: 'Tanggal', style: 'label', width: 110 },
                  {
                    text: formatDate(po.orderDate ?? po.createdAt),
                    style: 'value',
                  },
                ],
                margin: [0, 15, 0, 2],
              },
              {
                columns: [
                  { text: 'No. PO', style: 'label', width: 110 },
                  { text: po.purchaseOrderNo, style: 'value' },
                ],
                margin: [0, 0, 0, 2],
              },
              {
                columns: [
                  { text: 'Dibuat Oleh', style: 'label', width: 110 },
                  { text: po.buyer?.name ?? '-', style: 'value' },
                ],
                margin: [0, 0, 0, 2],
              },
              {
                columns: [
                  { text: 'Status', style: 'label', width: 110 },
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
      label: { fontSize: 9, color: '#6b7280' },
      value: { fontSize: 10, color: '#111827' },
      tableHeader: { fontSize: 9, bold: true, color: '#ffffff' },
    },

    defaultStyle: {
      font: 'Helvetica',
    },
  };
}
