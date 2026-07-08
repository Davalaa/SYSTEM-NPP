import type {
  Content,
  TDocumentDefinitions,
  TableCell,
} from 'pdfmake/interfaces';
import { terbilang } from '../terbilang';
import {
  buildLetterHeader,
  buildLetterLogoBlock,
  buildLetterFooterFn,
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
  recipientName?: string | null;
  subject?: string | null;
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
  shippingCost?: number;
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

function formatEd(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    month: '2-digit',
    year: 'numeric',
  });
}

function labelRow(label: string, value: string, bold = false): Content {
  return {
    columns: [
      { text: label, width: 85 },
      { text: ':', width: 10 },
      { text: value, bold, width: '*' },
    ],
    margin: [0, 1, 0, 1],
  };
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

  const letterDate = invoice.invoiceDate ?? invoice.createdAt;
  const cityDate = info.city
    ? `${info.city}, ${formatDate(letterDate)}`
    : formatDate(letterDate);
  const recipient =
    invoice.recipientName?.trim() ||
    `Bapak/Ibu Pimpinan ${invoice.customer.name}.`;
  const subject = invoice.subject?.trim() || 'Tagihan Pembayaran';

  // ─── Halaman 1: Surat Pengantar Tagihan ────────────────────────────
  const letterBody: Content[] = [
    ...buildLetterHeader(info, 'SURAT PENGANTAR TAGIHAN'),

    labelRow('Nomor Invoice', invoice.invoiceNo),
    labelRow('No. Sales Order', invoice.salesOrder.salesOrderNo),
    labelRow('Perihal', subject, true),

    { text: 'Kepada Yth,', bold: true, margin: [0, 10, 0, 3] },
    { text: recipient, bold: true },
    ...(invoice.customer.address
      ? [{ text: invoice.customer.address }]
      : []),

    { text: 'Dengan Hormat,', margin: [0, 10, 0, 3] },
    {
      text: `Bersama ini kami ${info.companyName} menyampaikan tagihan pembayaran atas pengiriman barang sesuai Sales Order No. ${invoice.salesOrder.salesOrderNo} kepada ${invoice.customer.name}. Rincian tagihan sebagaimana terlampir.`,
      alignment: 'justify',
      margin: [0, 0, 0, 8],
    },

    { text: 'Kondisi Pembayaran :', bold: true, margin: [0, 0, 0, 3] },
    {
      ol: [
        invoice.dueDate
          ? `Pembayaran ditunggu paling lambat tanggal ${formatDate(invoice.dueDate)}.`
          : 'Pembayaran ditunggu segera setelah tagihan ini diterima.',
        info.bankName && info.bankAccountNo
          ? `Pembayaran melalui transfer Bank ${info.bankName} No. Rek ${info.bankAccountNo} an. ${info.bankAccountName ?? info.companyName}.`
          : 'Pembayaran melalui transfer bank sesuai rekening yang tercantum pada lampiran.',
        `Total tagihan: ${formatRupiah(Number(invoice.grandTotal))} (${terbilang(Number(invoice.grandTotal))}).`,
      ],
      margin: [0, 0, 0, 8],
    },

    {
      text: 'Demikian surat pengantar tagihan ini kami sampaikan, atas perhatian dan kerjasamanya kami ucapkan terima kasih.',
      alignment: 'justify',
      margin: [0, 0, 0, 14],
    },

    { text: 'Hormat Kami,', margin: [0, 0, 0, 2] },
    { text: cityDate, margin: [0, 0, 0, 2] },
    { text: info.companyName, bold: true, margin: [0, 0, 0, 20] },
    ...(info.signatoryName
      ? [
          { text: info.signatoryName, bold: true, decoration: 'underline' as const },
          ...(info.signatoryTitle
            ? [{ text: info.signatoryTitle, bold: true }]
            : []),
        ]
      : [{ text: '(________________________)' }]),
  ];

  const letterPage: Content[] = [
    {
      columns: [
        { width: '*', text: '' },
        { width: 480, stack: letterBody },
        { width: '*', text: '' },
      ],
    },
  ];

  // ─── Halaman 2: Lampiran (tabel item invoice) ──────────────────────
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

  const lampiranPage: Content[] = [
    { stack: buildLetterLogoBlock(info), pageBreak: 'before' as const },
    {
      text: `Lampiran : ${invoice.invoiceNo}`,
      bold: true,
      margin: [0, 10, 0, 10],
    },

    {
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
          stack: [...bankContent, ...noteContent],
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
                { text: 'Biaya Ekspedisi', style: 'summaryLabel' },
                {
                  text: formatRupiah(Number(invoice.shippingCost ?? 0)),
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
  ];

  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [40, 40, 40, 60],
    footer: buildLetterFooterFn(info),

    content: [...letterPage, ...lampiranPage],

    styles: {
      letterCompanyName: {
        fontSize: 14,
        bold: true,
        color: '#0f766e',
      },
      letterDocTitle: {
        fontSize: 15,
        bold: true,
        decoration: 'underline',
        color: '#111827',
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
