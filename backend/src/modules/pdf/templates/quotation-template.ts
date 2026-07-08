import type {
  Content,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import {
  buildLetterHeader,
  buildLetterLogoBlock,
  buildLetterFooterFn,
  CompanyInfo,
  FALLBACK_COMPANY,
} from './company-header';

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
  quotationDate?: Date;
  validUntil: Date | null;
  status: string;
  recipientName?: string | null;
  subject?: string | null;
  customer: {
    name: string;
    address: string | null;
    phone: string | null;
  };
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

function formatDate(date: Date | null | undefined): string {
  if (!date) return '-';

  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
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

export function buildQuotationPdf(
  quotation: QuotationData,
  company?: CompanyInfo | null,
): TDocumentDefinitions {
  const info = company ?? FALLBACK_COMPANY;
  const letterDate = quotation.quotationDate ?? quotation.createdAt;
  const cityDate = info.city
    ? `${info.city}, ${formatDate(letterDate)}`
    : formatDate(letterDate);
  const recipient =
    quotation.recipientName?.trim() ||
    `Bapak/Ibu Pimpinan ${quotation.customer.name}.`;
  const subject = quotation.subject?.trim() || 'Penawaran Harga Obat-Obatan';

  // ─── Halaman 1: Surat Penawaran Harga ─────────────────────────────
  const letterPage: Content[] = [
    ...buildLetterHeader(info, 'SURAT PENAWARAN HARGA'),

    labelRow('Nomor Surat', quotation.quotationNo),
    labelRow('Lampiran', '1 (Satu) Set'),
    labelRow('Perihal', subject, true),

    { text: 'Kepada Yth,', bold: true, margin: [0, 16, 0, 4] },
    { text: recipient, bold: true },
    ...(quotation.customer.address
      ? [{ text: quotation.customer.address, margin: [0, 0, 0, 0] as [number, number, number, number] }]
      : []),

    { text: 'Dengan Hormat,', margin: [0, 16, 0, 4] },
    {
      text: `Bersama ini kami ${info.companyName} selaku Penyedia Produk Alat Kesehatan, Obat-Obatan, Linen, Gorden Rumah Sakit dan Jasa Kalibrasi Alat Kesehatan, ingin mengajukan penawaran harga untuk pemenuhan kebutuhan Bapak/Ibu di ${quotation.customer.name}. Terlampir penawaran harga produk dari kami :`,
      alignment: 'justify',
      margin: [0, 0, 0, 12],
    },

    { text: 'Kondisi Penawaran :', bold: true, margin: [0, 0, 0, 4] },
    {
      ol: [
        `Harga sudah termasuk PPN ${
          Number(quotation.tax) > 0 ? Number(quotation.tax) : 11
        }%.`,
        info.bankName && info.bankAccountNo
          ? `Pembayaran melalui transfer Bank ${info.bankName} No. Rek ${info.bankAccountNo} an. ${info.bankAccountName ?? info.companyName}.`
          : 'Pembayaran melalui transfer bank sesuai rekening yang tercantum pada invoice.',
        'Seluruh harga yang tercantum dapat berubah sewaktu-waktu.',
      ],
      margin: [0, 0, 0, 12],
    },

    {
      text: 'Demikian surat penawaran harga kami sampaikan, atas perhatian, dukungan dan kerjasamanya, kami ucapkan terima kasih.',
      alignment: 'justify',
      margin: [0, 0, 0, 24],
    },

    { text: 'Hormat Kami,', margin: [0, 0, 0, 2] },
    { text: cityDate, margin: [0, 0, 0, 2] },
    { text: info.companyName, bold: true, margin: [0, 0, 0, 40] },
    ...(info.signatoryName
      ? [
          { text: info.signatoryName, bold: true, decoration: 'underline' as const },
          ...(info.signatoryTitle
            ? [{ text: info.signatoryTitle, bold: true }]
            : []),
        ]
      : [{ text: '(________________________)' }]),
  ];

  // ─── Halaman 2: Lampiran (tabel item) ──────────────────────────────
  const itemRows: TableCell[][] = quotation.items.map((item, index) => {
    const displayUnit =
      item.unit && item.unit.trim() !== '' ? item.unit : item.product.unit;
    const taxRateVal = Number(item.taxRate ?? 0);
    const taxAmountVal = Number(item.taxAmount ?? 0);

    return [
      { text: String(index + 1), alignment: 'center' },
      { text: `${item.product.name}\n${item.product.code}`, fontSize: 9 },
      { text: String(Number(item.quantity)), alignment: 'center' },
      { text: displayUnit, alignment: 'center' },
      { text: formatRupiah(Number(item.price)), alignment: 'right' },
      { text: `${Number(item.discount)}%`, alignment: 'center' },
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

  const totalItemTax = quotation.items.reduce(
    (sum, item) => sum + Number(item.taxAmount ?? 0),
    0,
  );
  const afterDiscount = Number(quotation.subtotal) - Number(quotation.discount);
  const globalTaxAmount = afterDiscount * (Number(quotation.tax) / 100);

  const lampiranPage: Content[] = [
    { stack: buildLetterLogoBlock(info), pageBreak: 'before' as const },
    {
      text: `Lampiran : ${quotation.quotationNo}`,
      bold: true,
      margin: [0, 10, 0, 10],
    },
    {
      table: {
        headerRows: 1,
        widths: [18, '*', 28, 38, 60, 28, 50, 65],
        body: [
          [
            { text: 'No', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Nama Barang', style: 'plainTableHeader' },
            { text: 'Qty', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Satuan', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Harga', style: 'plainTableHeader', alignment: 'right' },
            { text: 'Disc', style: 'plainTableHeader', alignment: 'center' },
            { text: 'PPN', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Subtotal', style: 'plainTableHeader', alignment: 'right' },
          ],
          ...itemRows,
        ],
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => '#9ca3af',
        vLineColor: () => '#9ca3af',
      },
    },

    {
      margin: [0, 10, 0, 0],
      columns: [
        { width: '*', text: '' },
        {
          width: 240,
          table: {
            widths: ['*', 110],
            body: [
              [
                { text: 'Subtotal', style: 'summaryLabel' },
                { text: formatRupiah(quotation.subtotal), style: 'summaryValue', alignment: 'right' },
              ],
              [
                { text: 'Diskon Global', style: 'summaryLabel' },
                { text: '- ' + formatRupiah(quotation.discount), style: 'summaryValue', alignment: 'right' },
              ],
              ...(totalItemTax > 0
                ? [[
                    { text: 'PPN Item', style: 'summaryLabel' },
                    { text: formatRupiah(totalItemTax), style: 'summaryValue', alignment: 'right' as const },
                  ]]
                : []),
              ...(Number(quotation.tax) > 0
                ? [[
                    { text: `PPN Global (${quotation.tax}%)`, style: 'summaryLabel' },
                    { text: formatRupiah(globalTaxAmount), style: 'summaryValue', alignment: 'right' as const },
                  ]]
                : []),
              [
                { text: 'TOTAL', style: 'summaryLabelBold' },
                { text: formatRupiah(quotation.grandTotal), style: 'summaryValueBold', alignment: 'right' },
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
            margin: [0, 16, 0, 0] as [number, number, number, number],
            text: [{ text: 'Catatan: ', bold: true }, quotation.note],
            fontSize: 9,
          },
        ]
      : []),
  ];

  return {
    pageSize: 'A4',
    pageMargins: [50, 40, 50, 60],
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
      plainTableHeader: {
        fontSize: 8,
        bold: true,
        color: '#111827',
        fillColor: '#f3f4f6',
        margin: [0, 4, 0, 4],
      },
      summaryLabel: { fontSize: 9, color: '#6b7280' },
      summaryValue: { fontSize: 9, color: '#111827' },
      summaryLabelBold: { fontSize: 11, bold: true, color: '#111827' },
      summaryValueBold: { fontSize: 11, bold: true, color: '#111827' },
    },

    defaultStyle: {
      font: 'Helvetica',
      fontSize: 10,
    },
  };
}
