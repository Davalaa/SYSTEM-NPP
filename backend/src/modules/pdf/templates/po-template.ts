import type { TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import {
  buildFakturHeader,
  CompanyInfo,
  FALLBACK_COMPANY,
  PDF_FONT,
} from './company-header';

interface POItem {
  product: { name: string; code: string; unit: string };
  unit?: string | null;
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
  vendor: { code: string; name: string; address: string | null; phone: string | null };
  buyer: { name: string } | null;
  createdBy?: { name: string } | null;
  items: POItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  note: string | null;
}

function formatNum(value: number): string {
  return Number(value || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  const datePart = d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `${datePart} ${timePart}`;
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function buildPurchaseOrderPdf(
  po: PurchaseOrderData,
  company?: CompanyInfo | null,
): TDocumentDefinitions {
  const info = company ?? FALLBACK_COMPANY;

  const rightRows = [
    { label: 'No Transaksi', value: po.purchaseOrderNo },
    { label: 'Tanggal', value: formatDate(po.orderDate ?? po.createdAt) },
    { label: 'User', value: po.createdBy?.name ?? po.buyer?.name ?? '-' },
    { label: 'Supplier', value: `${po.vendor.code}-${po.vendor.name}` },
    { label: 'UP', value: '' },
    { label: 'Alamat', value: po.vendor.address ?? '-' },
  ];

  const itemRows: TableCell[][] = po.items.map((item, index) => {
    const displayUnit =
      item.unit && item.unit.trim() !== '' ? item.unit : item.product.unit;
    // Nama Item kadang wrap 2-3 baris (nama produk panjang) — sel lain yang
    // cuma 1 baris dikasih margin-top biar kelihatan center vertikal.
    const vCenter: [number, number, number, number] = [0, 6, 0, 0];
    return [
      { text: String(index + 1), alignment: 'center' as const, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: item.product.code, fontSize: PDF_FONT.tableCell, alignment: 'center' as const, margin: vCenter },
      { text: item.product.name, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: formatNum(item.quantity), alignment: 'center' as const, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: displayUnit, alignment: 'center' as const, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: formatNum(item.price), alignment: 'center' as const, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: formatNum(item.discount), alignment: 'center' as const, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: formatNum(item.total), alignment: 'center' as const, fontSize: PDF_FONT.tableCell, margin: vCenter },
    ];
  });

  const totalQty = po.items.reduce((sum, item) => sum + Number(item.quantity), 0);
  const subtotal = Number(po.subtotal);
  const discountPct = subtotal > 0 ? (Number(po.discount) / subtotal) * 100 : 0;
  const taxPct = subtotal > 0 ? (Number(po.tax) / subtotal) * 100 : 0;

  return {
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 40],
    footer: (currentPage: number, pageCount: number) => ({
      margin: [40, 0, 40, 0],
      columns: [
        {
          text: `${formatDateTime(new Date())}  ${(po.createdBy?.name ?? po.buyer?.name ?? '').toUpperCase()}`,
          fontSize: PDF_FONT.footerFinePrint,
          color: '#000000',
        },
        {
          text: `${currentPage} / ${pageCount}`,
          fontSize: PDF_FONT.footerFinePrint,
          color: '#000000',
          alignment: 'right' as const,
        },
      ],
    }),

    content: [
      ...buildFakturHeader(info, 'PESANAN PEMBELIAN (PO)', rightRows, [], 15),

      {
        margin: [0, 12, 0, 0],
        table: {
          headerRows: 1,
          widths: [16, 55, '*', 40, 40, 65, 45, 75],
          body: [
            [
              { text: 'No', style: 'tableHeader', alignment: 'center' },
              { text: 'Kode Item', style: 'tableHeader', alignment: 'center' },
              { text: 'Nama Item', style: 'tableHeader' },
              { text: 'Jml', style: 'tableHeader', alignment: 'center' },
              { text: 'Satuan', style: 'tableHeader', alignment: 'center' },
              { text: 'Harga', style: 'tableHeader', alignment: 'center' },
              { text: 'Pot', style: 'tableHeader', alignment: 'center' },
              { text: 'Total', style: 'tableHeader', alignment: 'center' },
            ],
            ...itemRows,
          ],
        },
        layout: {
          fillColor: (rowIndex: number) => (rowIndex % 2 === 0 ? '#f9fafb' : null),
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => '#000000',
          vLineColor: () => '#000000',
        },
      },

      {
        margin: [0, 10, 0, 0],
        columns: [
          {
            width: '*',
            stack: [
              {
                text: [
                  { text: 'Keterangan : ', bold: true },
                  { text: po.note ?? '-' },
                ],
                fontSize: PDF_FONT.note,
              },
            ],
          },
          {
            width: 250,
            table: {
              widths: ['*', 90],
              body: [
                [
                  { text: 'Jml Item', style: 'summaryLabel' },
                  { text: formatNum(totalQty), style: 'summaryValue', alignment: 'right' },
                ],
                [
                  { text: 'Sub Total', style: 'summaryLabel' },
                  { text: formatNum(subtotal), style: 'summaryValue', alignment: 'right' },
                ],
                [
                  { text: `Potongan (${discountPct.toFixed(2)}%)`, style: 'summaryLabel' },
                  { text: formatNum(Number(po.discount)), style: 'summaryValue', alignment: 'right' },
                ],
                [
                  { text: `PPN (${taxPct.toFixed(2)}%)`, style: 'summaryLabel' },
                  { text: formatNum(Number(po.tax)), style: 'summaryValue', alignment: 'right' },
                ],
                [
                  { text: 'TOTAL AKHIR', style: 'summaryLabelBold' },
                  {
                    text: formatNum(Number(po.grandTotal)),
                    style: 'summaryValueBold',
                    alignment: 'right',
                  },
                ],
                [
                  { text: 'DP', style: 'summaryLabel' },
                  { text: formatNum(0), style: 'summaryValue', alignment: 'right' },
                ],
              ],
            },
            layout: 'noBorders',
          },
        ],
      },

      {
        margin: [0, 30, 0, 0],
        columns: [
          {
            width: '*',
            stack: [
              { text: 'Hormat Kami,', alignment: 'center', fontSize: PDF_FONT.signature },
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
      summaryLabel: {
        fontSize: PDF_FONT.summaryLabel,
        color: '#000000',
      },
      summaryValue: {
        fontSize: PDF_FONT.summaryValue,
        color: '#111827',
      },
      summaryLabelBold: {
        fontSize: PDF_FONT.summaryTotal,
        bold: true,
        color: '#111827',
      },
      summaryValueBold: {
        fontSize: PDF_FONT.summaryTotal,
        bold: true,
        color: '#111827',
      },
    },

    defaultStyle: {
      font: 'Helvetica',
      fontSize: PDF_FONT.body,
    },
  };
}
