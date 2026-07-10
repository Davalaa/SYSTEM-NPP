import type {
  Content,
  TDocumentDefinitions,
  TableCell,
} from 'pdfmake/interfaces';
import { terbilang } from '../terbilang';
import {
  buildFakturHeader,
  buildLetterHeader,
  buildLetterFooterFn,
  CompanyInfo,
  FALLBACK_COMPANY,
  PDF_FONT,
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
    code: string;
    name: string;
    address: string | null;
    phone: string | null;
  };
  salesOrder: {
    salesOrderNo: string;
    items: InvoiceItem[];
  };
  items?: InvoiceItem[];
  payments?: { amount: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  shippingCost?: number;
  grandTotal: number;
  note: string | null;
}

function formatNum(value: number): string {
  return Number(value || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDateLong(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatDateShort(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  const datePart = formatDateShort(d);
  const timePart = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `${datePart} ${timePart}`;
}

function labelRow(label: string, value: string, bold = false): Content {
  return {
    columns: [
      { text: label, width: 85, fontSize: PDF_FONT.fieldLabel },
      { text: ':', width: 10, fontSize: PDF_FONT.fieldLabel },
      { text: value, bold, width: '*', fontSize: PDF_FONT.fieldValue },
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
    ? `${info.city}, ${formatDateLong(letterDate)}`
    : formatDateLong(letterDate);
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

    { text: 'Kepada Yth,', bold: true, fontSize: PDF_FONT.note, margin: [0, 10, 0, 3] },
    { text: recipient, bold: true, fontSize: PDF_FONT.note },
    ...(invoice.customer.address
      ? [{ text: invoice.customer.address, fontSize: PDF_FONT.note }]
      : []),

    { text: 'Dengan Hormat,', fontSize: PDF_FONT.note, margin: [0, 10, 0, 3] },
    {
      text: `Bersama ini kami ${info.companyName} menyampaikan tagihan pembayaran atas pengiriman barang sesuai Sales Order No. ${invoice.salesOrder.salesOrderNo} kepada ${invoice.customer.name}. Rincian tagihan sebagaimana terlampir.`,
      alignment: 'justify',
      fontSize: PDF_FONT.note,
      margin: [0, 0, 0, 8],
    },

    { text: 'Kondisi Pembayaran :', bold: true, fontSize: PDF_FONT.note, margin: [0, 0, 0, 3] },
    {
      ol: [
        invoice.dueDate
          ? `Pembayaran ditunggu paling lambat tanggal ${formatDateLong(invoice.dueDate)}.`
          : 'Pembayaran ditunggu segera setelah tagihan ini diterima.',
        info.bankName && info.bankAccountNo
          ? `Pembayaran melalui transfer Bank ${info.bankName} No. Rek ${info.bankAccountNo} an. ${info.bankAccountName ?? info.companyName}.`
          : 'Pembayaran melalui transfer bank sesuai rekening yang tercantum pada lampiran.',
        `Total tagihan: ${formatNum(Number(invoice.grandTotal))} (${terbilang(Number(invoice.grandTotal))}).`,
      ],
      fontSize: PDF_FONT.note,
      margin: [0, 0, 0, 8],
    },

    {
      text: 'Demikian surat pengantar tagihan ini kami sampaikan, atas perhatian dan kerjasamanya kami ucapkan terima kasih.',
      alignment: 'justify',
      fontSize: PDF_FONT.note,
      margin: [0, 0, 0, 14],
    },

    { text: 'Hormat Kami,', fontSize: PDF_FONT.note, margin: [0, 0, 0, 2] },
    { text: cityDate, fontSize: PDF_FONT.note, margin: [0, 0, 0, 2] },
    { text: info.companyName, bold: true, fontSize: PDF_FONT.note, margin: [0, 0, 0, 20] },
    ...(info.signatoryName
      ? [
          {
            text: info.signatoryName,
            bold: true,
            fontSize: PDF_FONT.note,
            decoration: 'underline' as const,
          },
          ...(info.signatoryTitle
            ? [
                {
                  text: info.signatoryTitle,
                  bold: true,
                  fontSize: PDF_FONT.note,
                  margin: [0, 3, 0, 0] as [number, number, number, number],
                },
              ]
            : []),
        ]
      : [{ text: '(________________________)', fontSize: PDF_FONT.note }]),
  ];

  const letterPage: Content[] = [
    {
      columns: [
        { width: '*', text: '' },
        { width: 460, stack: letterBody },
        { width: '*', text: '' },
      ],
    },
  ];

  // ─── Halaman 2: Lampiran (Faktur Penjualan) ────────────────────────
  const bankExtraLines: Content[] =
    info.bankName || info.bankAccountNo
      ? [
          {
            text: `BANK ${info.bankName ?? ''} : ${info.bankAccountNo ?? ''} a.n ${info.bankAccountName ?? info.companyName}`,
            bold: true,
            fontSize: PDF_FONT.companyInfo,
            margin: [0, 4, 0, 0],
          },
        ]
      : [];

  const rightRows = [
    { label: 'No Transaksi', value: invoice.invoiceNo },
    { label: 'Tanggal', value: formatDateTime(invoice.invoiceDate ?? invoice.createdAt) },
    { label: 'Kode Sales', value: '' },
    { label: 'Pelanggan', value: `${invoice.customer.code}-${invoice.customer.name}` },
    { label: 'Alamat', value: invoice.customer.address ?? '-' },
    { label: 'Dokter', value: '' },
    { label: 'Rumah Sakit', value: '' },
  ];

  const itemRows: TableCell[][] = items.map((item, index) => {
    const displayUnit =
      item.unit && item.unit.trim() !== '' ? item.unit : item.product.unit;

    return [
      { text: String(index + 1), alignment: 'center', fontSize: PDF_FONT.tableCell },
      { text: item.product.code, fontSize: PDF_FONT.tableCell, alignment: 'center' },
      { text: item.product.name, fontSize: PDF_FONT.tableCell },
      { text: formatNum(item.quantity), alignment: 'center', fontSize: PDF_FONT.tableCell },
      { text: displayUnit, alignment: 'center', fontSize: PDF_FONT.tableCell },
      { text: formatNum(item.price), alignment: 'right', fontSize: PDF_FONT.tableCell },
      { text: formatNum(item.discount), alignment: 'center', fontSize: PDF_FONT.tableCell },
      { text: formatNum(item.total), alignment: 'right', fontSize: PDF_FONT.tableCell },
      {
        text: item.expiryDate ? formatDateShort(item.expiryDate) : '-',
        alignment: 'center',
        fontSize: PDF_FONT.tableCell,
      },
      {
        text: item.batchNumber || '-',
        alignment: 'center',
        fontSize: PDF_FONT.tableCell,
      },
    ];
  });

  const totalQty = items.reduce((sum, item) => sum + Number(item.quantity), 0);
  const totalItemTax = items.reduce(
    (sum, item) => sum + Number(item.taxAmount ?? 0),
    0,
  );
  const taxAmount = totalItemTax > 0 ? totalItemTax : Number(invoice.tax);
  const subtotal = Number(invoice.subtotal);
  const discountPct = subtotal > 0 ? (Number(invoice.discount) / subtotal) * 100 : 0;
  const taxPct = subtotal > 0 ? (taxAmount / subtotal) * 100 : 0;

  const tunai = (invoice.payments ?? []).reduce(
    (sum, p) => sum + Number(p.amount),
    0,
  );
  const kredit = Number(invoice.grandTotal) - tunai;

  const terbilangGrandTotal = terbilang(Number(invoice.grandTotal));

  const lampiranPage: Content[] = [
    {
      text: `Lampiran : ${invoice.invoiceNo}`,
      bold: true,
      fontSize: PDF_FONT.summaryTotal,
      margin: [0, 0, 0, 8],
      pageBreak: 'before' as const,
    },

    ...buildFakturHeader(info, 'FAKTUR PENJUALAN', rightRows, bankExtraLines),

    {
      margin: [0, 12, 0, 0],
      table: {
        headerRows: 1,
        widths: [16, 46, '*', 30, 30, 52, 28, 58, 42, 55],
        body: [
          [
            { text: 'No', style: 'tableHeader', alignment: 'center' },
            { text: 'Kode Item', style: 'tableHeader', alignment: 'center' },
            { text: 'Nama Item', style: 'tableHeader' },
            { text: 'Jml', style: 'tableHeader', alignment: 'center' },
            { text: 'Satuan', style: 'tableHeader', alignment: 'center' },
            { text: 'Harga', style: 'tableHeader', alignment: 'right' },
            { text: 'Pot', style: 'tableHeader', alignment: 'center' },
            { text: 'Total', style: 'tableHeader', alignment: 'right' },
            { text: 'ED', style: 'tableHeader', alignment: 'center' },
            { text: 'Batch', style: 'tableHeader', alignment: 'center' },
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
            {
              text: [
                { text: 'Keterangan : ', bold: true },
                { text: invoice.note ?? '-' },
              ],
              fontSize: PDF_FONT.note,
            },
            {
              text: [
                { text: 'Terbilang : ', bold: true, italics: true },
                {
                  text: `${terbilangGrandTotal.charAt(0).toUpperCase()}${terbilangGrandTotal.slice(1)}`,
                  italics: true,
                },
              ],
              fontSize: PDF_FONT.note,
              margin: [0, 4, 0, 0],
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
                {
                  text: formatNum(Number(invoice.discount)),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: `Pajak (${taxPct.toFixed(2)}%)`, style: 'summaryLabel' },
                { text: formatNum(taxAmount), style: 'summaryValue', alignment: 'right' },
              ],
              [
                { text: 'Biaya Lain', style: 'summaryLabel' },
                {
                  text: formatNum(Number(invoice.shippingCost ?? 0)),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Tanggal Jt', style: 'summaryLabel' },
                { text: formatDateShort(invoice.dueDate), style: 'summaryValue', alignment: 'right' },
              ],
              [
                { text: 'TOTAL AKHIR', style: 'summaryLabelBold' },
                {
                  text: formatNum(Number(invoice.grandTotal)),
                  style: 'summaryValueBold',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Tunai', style: 'summaryLabel' },
                { text: formatNum(tunai), style: 'summaryValue', alignment: 'right' },
              ],
              [
                { text: 'Kredit', style: 'summaryLabel' },
                { text: formatNum(kredit), style: 'summaryValue', alignment: 'right' },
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
                          fontSize: PDF_FONT.companyInfo,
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
  ];

  return {
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 50],
    footer: buildLetterFooterFn(info),

    content: [...letterPage, ...lampiranPage],

    styles: {
      letterCompanyName: {
        fontSize: PDF_FONT.letterCompanyName,
        bold: true,
        color: '#0f766e',
      },
      letterDocTitle: {
        fontSize: PDF_FONT.letterDocTitle,
        bold: true,
        decoration: 'underline',
        color: '#111827',
      },
      tableHeader: {
        fontSize: PDF_FONT.tableHeader,
        bold: true,
        color: '#ffffff',
        margin: [0, 5, 0, 5],
      },
      summaryLabel: {
        fontSize: PDF_FONT.summaryLabel,
        color: '#6b7280',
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
