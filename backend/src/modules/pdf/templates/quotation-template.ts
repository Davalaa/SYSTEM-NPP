import type {
  Content,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import {
  buildLetterHeader,
  buildFakturHeader,
  buildLetterFooterFn,
  CompanyInfo,
  FALLBACK_COMPANY,
  PDF_FONT,
} from './company-header';

interface QuotationItem {
  product: {
    name: string;
    code: string;
    unit: string;
    productType: string | null;
    material: string | null;
    size: string | null;
    color: string | null;
    tkdnPercent: number | null;
    usageNote: string | null;
    category: { type: string } | null;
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
    code: string;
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
  introText?: string | null;
  offerConditions?: string | null;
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

function formatDateShort(date: Date | string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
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

    { text: 'Kepada Yth,', bold: true, lineHeight: 1.5, margin: [0, 16, 0, 4] },
    { text: recipient, bold: true, lineHeight: 1.5, margin: [0, 0, 0, 2] },
    ...(quotation.customer.address
      ? [
        {
          text: quotation.customer.address,
          lineHeight: 1.5,
          margin: [0, 0, 0, 0] as [number, number, number, number],
        },
      ]
      : []),

    { text: 'Dengan Hormat,', lineHeight: 1.5, margin: [0, 16, 0, 4] },
    {
      text: quotation.introText && quotation.introText.trim() !== ''
        ? quotation.introText
        : `Bersama ini kami ${info.companyName} selaku Penyedia Produk Alat Kesehatan, Obat-Obatan, Linen, Gorden Rumah Sakit dan Jasa Kalibrasi Alat Kesehatan, ingin mengajukan penawaran harga untuk pemenuhan kebutuhan Bapak/Ibu di ${quotation.customer.name}. Terlampir penawaran harga produk dari kami :`,
      alignment: 'justify',
      lineHeight: 1.5,
      margin: [0, 0, 0, 12],
    },

    { text: 'Kondisi Penawaran :', bold: true, lineHeight: 1.5, margin: [0, 0, 0, 4] },
    ...(quotation.offerConditions && quotation.offerConditions.trim() !== ''
      ? [
          {
            text: quotation.offerConditions,
            lineHeight: 1.5,
            margin: [0, 0, 0, 12] as [number, number, number, number],
          },
        ]
      : [
          {
            ol: [
              `Harga sudah termasuk PPN ${Number(quotation.tax) > 0 ? Number(quotation.tax) : 11
              }%.`,
              info.bankName && info.bankAccountNo
                ? `Pembayaran melalui transfer Bank ${info.bankName} No. Rek ${info.bankAccountNo} an. ${info.bankAccountName ?? info.companyName}.`
                : 'Pembayaran melalui transfer bank sesuai rekening yang tercantum pada invoice.',
              'Seluruh harga yang tercantum dapat berubah sewaktu-waktu.',
            ],
            lineHeight: 1.5,
            margin: [0, 0, 0, 12] as [number, number, number, number],
          },
        ]),

    {
      text: 'Demikian surat penawaran harga kami sampaikan, atas perhatian, dukungan dan kerjasamanya, kami ucapkan terima kasih.',
      alignment: 'justify',
      lineHeight: 1.5,
      margin: [0, 0, 0, 24],
    },

    { text: 'Hormat Kami,', margin: [0, 0, 0, 2] },
    { text: cityDate, margin: [0, 0, 0, 2] },
    { text: info.companyName, bold: true, margin: [0, 0, 0, 80] },

    ...(info.signatureSphBase64 || info.stampBase64
      ? [
          {
            // Pindahkan posisi gambar ke atas sedikit (menimpa area kosong)
            margin: [0, -70, 0, 0] as [number, number, number, number],
            stack: [
              ...(info.stampBase64
                ? [{ image: info.stampBase64, width: 130, margin: [0, 0, 0, 0] as [number, number, number, number] }]
                : []),
              ...(info.signatureSphBase64
                ? [{ image: info.signatureSphBase64, width: 160, margin: info.stampBase64 ? [-15, -75, 0, 0] as [number, number, number, number] : [0, 10, 0, 0] as [number, number, number, number] }]
                : []),
            ],
          },
          {
            text: info.sphSignatoryName || info.signatoryName || '',
            bold: true,
            decoration: 'underline' as const,
            margin: [0, 5, 0, 0] as [number, number, number, number],
          },
          ...(info.sphSignatoryTitle || info.signatoryTitle
            ? [
                {
                  text: info.sphSignatoryTitle || info.signatoryTitle || '',
                  bold: true,
                  margin: [0, 3, 0, 0] as [number, number, number, number],
                },
              ]
            : []),
        ]
      : [
          {
            text: info.sphSignatoryName || info.signatoryName || '(________________________)',
            bold: true,
            decoration: (info.sphSignatoryName || info.signatoryName) ? 'underline' as const : undefined,
          },
          ...(info.sphSignatoryTitle || info.signatoryTitle
            ? [
                {
                  text: info.sphSignatoryTitle || info.signatoryTitle || '',
                  bold: true,
                  margin: [0, 3, 0, 0] as [number, number, number, number],
                },
              ]
            : []),
        ]),
  ];

  // ─── Halaman 2: Lampiran (tabel item) ──────────────────────────────
  // "Nama Barang" selalu 2 baris (nama + kode dipaksa newline), jadi sel
  // lain yang cuma 1 baris dikasih margin-top biar kelihatan center
  // vertikal, bukan nempel di atas baris.
  const vCenter: [number, number, number, number] = [0, 6, 0, 0];

  const standardItems = quotation.items.filter(
    (item) => item.product.category?.type !== 'LINEN',
  );
  const linenItems = quotation.items.filter(
    (item) => item.product.category?.type === 'LINEN',
  );

  const itemRows: TableCell[][] = standardItems.map((item, index) => {
    const displayUnit =
      item.unit && item.unit.trim() !== '' ? item.unit : item.product.unit;
    const taxRateVal = Number(item.taxRate ?? 0);

    return [
      { text: String(index + 1), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: `${item.product.name}\n${item.product.code}`, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: String(Number(item.quantity)), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: displayUnit, alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: formatRupiah(Number(item.price)), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: `${Number(item.discount)}%`, alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      {
        text: taxRateVal > 0 ? `${taxRateVal}%` : '-',
        alignment: 'center',
        fontSize: PDF_FONT.tableCell,
        margin: vCenter,
      },
      { text: formatRupiah(Number(item.total)), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
    ];
  });

  // Item Linen ikut dihitung ke Subtotal/Grand Total dokumen (sama seperti item
  // Obat) — tabel dicetak dengan kolom identitas produk (Tipe Produk/Material/
  // Ukuran/Warna) plus Qty/Harga/Disc/PPN/Subtotal seperti tabel item biasa.
  const linenItemRows: TableCell[][] = linenItems.map((item, index) => {
    const taxRateVal = Number(item.taxRate ?? 0);

    return [
      { text: String(index + 1), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: `${item.product.name}\n${item.product.code}`, fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: item.product.productType || '-', alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: item.product.material || '-', alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: item.product.size || '-', alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: item.product.color || '-', alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: String(Number(item.quantity)), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: formatRupiah(Number(item.price)), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      { text: `${Number(item.discount)}%`, alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
      {
        text: taxRateVal > 0 ? `${taxRateVal}%` : '-',
        alignment: 'center',
        fontSize: PDF_FONT.tableCell,
        margin: vCenter,
      },
      { text: formatRupiah(Number(item.total)), alignment: 'center', fontSize: PDF_FONT.tableCell, margin: vCenter },
    ];
  });

  const totalItemTax = quotation.items.reduce(
    (sum, item) => sum + Number(item.taxAmount ?? 0),
    0,
  );
  const afterDiscount = Number(quotation.subtotal) - Number(quotation.discount);
  const globalTaxAmount = afterDiscount * (Number(quotation.tax) / 100);

  const rightRows = [
    { label: 'No Surat', value: quotation.quotationNo },
    { label: 'Tanggal', value: formatDateShort(quotation.quotationDate ?? quotation.createdAt) },
    { label: 'Pelanggan', value: `${quotation.customer.code}-${quotation.customer.name}` },
    { label: 'Alamat', value: quotation.customer.address ?? '-' },
    { label: 'Berlaku Hingga', value: formatDate(quotation.validUntil) },
  ];

  const linenSection: Content[] =
    linenItemRows.length > 0
      ? [
        {
          text: 'Item Linen',
          bold: true,
          fontSize: PDF_FONT.tableHeader,
          margin: [0, 10, 0, 4],
        },
        {
          table: {
            headerRows: 1,
            widths: [16, '*', 42, 48, 35, 38, 22, 46, 28, 26, 50],
            body: [
              [
                { text: 'No', style: 'plainTableHeader', alignment: 'center' },
                { text: 'Nama Barang', style: 'plainTableHeader' },
                { text: 'Tipe Produk', style: 'plainTableHeader', alignment: 'center' },
                { text: 'Material', style: 'plainTableHeader', alignment: 'center' },
                { text: 'Ukuran', style: 'plainTableHeader', alignment: 'center' },
                { text: 'Warna', style: 'plainTableHeader', alignment: 'center' },
                { text: 'Qty', style: 'plainTableHeader', alignment: 'center' },
                { text: 'Harga', style: 'plainTableHeader', alignment: 'center' },
                { text: 'Disc', style: 'plainTableHeader', alignment: 'center' },
                { text: 'PPN', style: 'plainTableHeader', alignment: 'center' },
                { text: 'Subtotal', style: 'plainTableHeader', alignment: 'center' },
              ],
              ...linenItemRows,
            ],
          },
          layout: {
            hLineWidth: () => 0.5,
            vLineWidth: () => 0.5,
            hLineColor: () => '#000000',
            vLineColor: () => '#000000',
          },
        },
      ]
      : [];

  const lampiranPage: Content[] = [
    {
      text: `Lampiran : ${quotation.quotationNo}`,
      bold: true,
      fontSize: PDF_FONT.summaryTotal,
      margin: [0, 0, 0, 8],
      pageBreak: 'before' as const,
    },
    ...buildFakturHeader(info, 'SURAT PENAWARAN HARGA', rightRows, [], 15),
    {
      margin: [0, 12, 0, 0] as [number, number, number, number],
      table: {
        headerRows: 1,
        widths: [18, '*', 28, 38, 60, 28, 50, 65],
        body: [
          [
            { text: 'No', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Nama Barang', style: 'plainTableHeader' },
            { text: 'Qty', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Satuan', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Harga', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Disc', style: 'plainTableHeader', alignment: 'center' },
            { text: 'PPN', style: 'plainTableHeader', alignment: 'center' },
            { text: 'Subtotal', style: 'plainTableHeader', alignment: 'center' },
          ],
          ...itemRows,
        ],
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => '#000000',
        vLineColor: () => '#000000',
      },
    },

    ...linenSection,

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
                {
                  text: formatRupiah(quotation.subtotal),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              [
                { text: 'Diskon Global', style: 'summaryLabel' },
                {
                  text: '- ' + formatRupiah(quotation.discount),
                  style: 'summaryValue',
                  alignment: 'right',
                },
              ],
              ...(totalItemTax > 0
                ? [
                  [
                    { text: 'PPN Item', style: 'summaryLabel' },
                    {
                      text: formatRupiah(totalItemTax),
                      style: 'summaryValue',
                      alignment: 'right' as const,
                    },
                  ],
                ]
                : []),
              ...(Number(quotation.tax) > 0
                ? [
                  [
                    {
                      text: `PPN Global (${quotation.tax}%)`,
                      style: 'summaryLabel',
                    },
                    {
                      text: formatRupiah(globalTaxAmount),
                      style: 'summaryValue',
                      alignment: 'right' as const,
                    },
                  ],
                ]
                : []),
              [
                { text: 'TOTAL', style: 'summaryLabelBold' },
                {
                  text: formatRupiah(quotation.grandTotal),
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

    ...(quotation.note
      ? [
        {
          margin: [0, 16, 0, 0] as [number, number, number, number],
          text: [{ text: 'Catatan: ', bold: true }, quotation.note],
          fontSize: PDF_FONT.note,
        },
      ]
      : []),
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
        color: '#111827',
      },
      letterDocTitle: {
        fontSize: PDF_FONT.letterDocTitle,
        bold: true,
        decoration: 'underline',
        color: '#111827',
      },
      plainTableHeader: {
        fontSize: PDF_FONT.tableHeader,
        bold: true,
        color: '#111827',
        margin: [0, 4, 0, 4],
      },
      summaryLabel: { fontSize: PDF_FONT.summaryLabel, color: '#000000' },
      summaryValue: { fontSize: PDF_FONT.summaryValue, color: '#111827' },
      summaryLabelBold: { fontSize: PDF_FONT.summaryTotal, bold: true, color: '#111827' },
      summaryValueBold: { fontSize: PDF_FONT.summaryTotal, bold: true, color: '#111827' },
    },

    defaultStyle: {
      font: 'Helvetica',
      fontSize: PDF_FONT.body,
    },
  };
}
