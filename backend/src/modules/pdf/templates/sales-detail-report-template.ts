import type {
  Content,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import { buildCompanyHeader, type CompanyInfo } from './company-header';

interface SalesDetailItem {
  quantity: number;
  unit: string;
  price: number | string;
  discount: number | string;
  total: number | string;
  product: { code: string; name: string };
}

interface SalesDetailInvoice {
  invoiceNo: string;
  invoiceDate: Date;
  subtotal: number | string;
  discount: number | string;
  tax: number | string;
  grandTotal: number | string;
  customer: { code: string; name: string; address: string | null };
  items: SalesDetailItem[];
}

function formatRupiah(value: number | string): string {
  return (
    'Rp ' +
    Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })
  );
}

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// Laporan penjualan detail: satu blok per invoice (no transaksi, tanggal,
// customer, alamat), diikuti tabel item, ditutup subtotal/pajak/total akhir
// per invoice — lalu grand total semua invoice di akhir dokumen.
export function buildSalesDetailReportPdf(
  company: CompanyInfo | null | undefined,
  invoices: SalesDetailInvoice[],
  periodLabel: string,
): TDocumentDefinitions {
  const content: Content[] = [
    ...buildCompanyHeader(company, 'LAPORAN PENJUALAN DETAIL', periodLabel),
  ];

  let totalItems = 0;
  let totalQuantity = 0;
  let sumSubtotal = 0;
  let sumDiscount = 0;
  let sumTax = 0;
  let sumGrandTotal = 0;

  for (const inv of invoices) {
    totalItems += inv.items.length;

    const itemHeaderRow: TableCell[] = [
      { text: 'No', style: 'tableHeader' },
      { text: 'Kd. Item', style: 'tableHeader' },
      { text: 'Nama Item', style: 'tableHeader' },
      { text: 'Jml', style: 'tableHeader', alignment: 'right' },
      { text: 'Satuan', style: 'tableHeader' },
      { text: 'Harga', style: 'tableHeader', alignment: 'right' },
      { text: 'Disc %', style: 'tableHeader', alignment: 'right' },
      { text: 'Total', style: 'tableHeader', alignment: 'right' },
    ];

    const itemRows: TableCell[][] = inv.items.map((item, index) => {
      totalQuantity += item.quantity;
      return [
        { text: String(index + 1), fontSize: 9.5 },
        { text: item.product.code, fontSize: 9.5 },
        { text: item.product.name, fontSize: 9.5 },
        { text: String(item.quantity), fontSize: 9.5, alignment: 'right' },
        { text: item.unit, fontSize: 9.5 },
        { text: formatRupiah(item.price), fontSize: 9.5, alignment: 'right' },
        {
          text: `${Number(item.discount)}%`,
          fontSize: 9.5,
          alignment: 'right',
        },
        { text: formatRupiah(item.total), fontSize: 9.5, alignment: 'right' },
      ];
    });

    sumSubtotal += Number(inv.subtotal);
    sumDiscount += Number(inv.discount);
    sumTax += Number(inv.tax);
    sumGrandTotal += Number(inv.grandTotal);

    content.push(
      {
        margin: [0, 14, 0, 4],
        columns: [
          { width: 90, text: inv.invoiceNo, bold: true, fontSize: 9 },
          { width: 55, text: formatDate(inv.invoiceDate), fontSize: 9 },
          { width: 50, text: inv.customer.code, fontSize: 9 },
          {
            width: '*',
            stack: [
              { text: inv.customer.name, bold: true, fontSize: 9 },
              {
                text: inv.customer.address ?? '-',
                fontSize: 9.5,
                color: '#000000',
              },
            ],
          },
        ],
      },
      {
        table: {
          headerRows: 1,
          widths: [18, 55, '*', 30, 40, 60, 35, 65],
          body: [itemHeaderRow, ...itemRows],
        },
        layout: {
          fillColor: (rowIndex: number) => (rowIndex % 2 === 0 ? '#f9fafb' : null),
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => '#000000',
          vLineColor: () => '#000000',
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
      },
      {
        margin: [0, 4, 0, 0],
        columns: [
          { width: '*', text: '' },
          {
            width: 220,
            table: {
              widths: ['*', 100],
              body: [
                [
                  { text: 'Subtotal', fontSize: 9.5 },
                  {
                    text: formatRupiah(inv.subtotal),
                    fontSize: 9.5,
                    alignment: 'right',
                  },
                ],
                [
                  { text: 'Diskon', fontSize: 9.5 },
                  {
                    text: formatRupiah(inv.discount),
                    fontSize: 9.5,
                    alignment: 'right',
                  },
                ],
                [
                  { text: 'Pajak', fontSize: 9.5 },
                  {
                    text: formatRupiah(inv.tax),
                    fontSize: 9.5,
                    alignment: 'right',
                  },
                ],
                [
                  { text: 'Total Akhir', bold: true, fontSize: 9 },
                  {
                    text: formatRupiah(inv.grandTotal),
                    bold: true,
                    fontSize: 9,
                    alignment: 'right',
                  },
                ],
              ],
            },
            layout: 'noBorders',
          },
        ],
      },
    );
  }

  content.push(
    {
      margin: [0, 20, 0, 0],
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: 515,
          y2: 0,
          lineWidth: 1,
          lineColor: '#111827',
        },
      ],
    },
    {
      margin: [0, 10, 0, 0],
      columns: [
        { width: '*', text: '' },
        {
          width: 260,
          table: {
            widths: ['*', 140],
            body: [
              [
                { text: 'Jumlah Invoice', style: 'summaryLabel' },
                {
                  text: String(invoices.length),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Jumlah Item', style: 'summaryLabel' },
                {
                  text: String(totalItems),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Total Qty', style: 'summaryLabel' },
                {
                  text: String(totalQuantity),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Sub Total', style: 'summaryLabel' },
                {
                  text: formatRupiah(sumSubtotal),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Diskon', style: 'summaryLabel' },
                {
                  text: formatRupiah(sumDiscount),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Pajak', style: 'summaryLabel' },
                {
                  text: formatRupiah(sumTax),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Total Akhir', style: 'summaryLabelBold' },
                {
                  text: formatRupiah(sumGrandTotal),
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
  );

  return {
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],
    content,
    styles: {
      companyName: { fontSize: 14, bold: true, color: '#111827' },
      companyInfo: { fontSize: 9.5, color: '#000000' },
      docTitle: { fontSize: 17, bold: true, color: '#111827' },
      docNumber: { fontSize: 10, color: '#000000', margin: [0, 4, 0, 0] },
      tableHeader: {
        fontSize: 9.5,
        bold: true,
        color: '#111827',
        margin: [0, 4, 0, 4],
      },
      summaryLabel: { fontSize: 10, color: '#000000' },
      summaryValue: { fontSize: 10, color: '#111827' },
      summaryLabelBold: { fontSize: 12, bold: true, color: '#111827' },
      summaryValueBold: { fontSize: 12, bold: true, color: '#111827' },
    },
    defaultStyle: {
      font: 'Helvetica',
      fontSize: 9.5,
    },
  };
}
