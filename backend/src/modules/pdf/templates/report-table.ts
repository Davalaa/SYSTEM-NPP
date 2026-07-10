import type {
  Content,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import { buildCompanyHeader, type CompanyInfo } from './company-header';

export interface ReportColumn {
  header: string;
  key: string;
  align?: 'left' | 'right' | 'center';
  width?: number | string;
}

export interface ReportSummaryLine {
  label: string;
  value: string;
  bold?: boolean;
}

export interface ReportPdfOptions {
  docTitle: string;
  docSubtitle: string;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  summaryLines?: ReportSummaryLine[];
}

// Template generik untuk laporan tabular (Income/Expenses/Aging/Produk/
// Cashflow) — satu tabel + ringkasan opsional di bawahnya, pakai kop surat
// perusahaan yang sama dengan dokumen transaksi (Invoice/PO/dll).
export function buildReportPdf(
  company: CompanyInfo | null | undefined,
  opts: ReportPdfOptions,
): TDocumentDefinitions {
  const headerRow: TableCell[] = opts.columns.map((c) => ({
    text: c.header,
    style: 'tableHeader',
    alignment: c.align ?? 'left',
  }));

  const bodyRows: TableCell[][] = opts.rows.map((row) =>
    opts.columns.map((c) => ({
      text: String(row[c.key] ?? '-'),
      alignment: c.align ?? 'left',
      fontSize: 8,
    })),
  );

  const widths = opts.columns.map((c) => c.width ?? '*');

  const content: Content[] = [
    ...buildCompanyHeader(company, opts.docTitle, opts.docSubtitle),
    {
      margin: [0, 16, 0, 0],
      table: {
        headerRows: 1,
        widths,
        body: [headerRow, ...bodyRows],
      },
      layout: {
        fillColor: (rowIndex: number) =>
          rowIndex === 0 ? '#1f2937' : rowIndex % 2 === 0 ? '#f9fafb' : null,
        hLineWidth: () => 0.5,
        vLineWidth: () => 0,
        hLineColor: () => '#e5e7eb',
      },
    },
  ];

  if (opts.summaryLines && opts.summaryLines.length > 0) {
    content.push({
      margin: [0, 12, 0, 0],
      columns: [
        { width: '*', text: '' },
        {
          width: 260,
          table: {
            widths: ['*', 140],
            body: opts.summaryLines.map((s) => [
              {
                text: s.label,
                style: s.bold ? 'summaryLabelBold' : 'summaryLabel',
              },
              {
                text: s.value,
                alignment: 'right' as const,
                style: s.bold ? 'summaryValueBold' : 'summaryValue',
              },
            ]),
          },
          layout: 'noBorders',
        },
      ],
    });
  }

  content.push({
    margin: [0, 24, 0, 0],
    text: 'Dokumen ini dibuat secara otomatis oleh sistem NPP Business Operating System.',
    fontSize: 8,
    color: '#9ca3af',
    alignment: 'center',
  });

  return {
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],
    content,
    styles: {
      companyName: { fontSize: 13, bold: true, color: '#111827' },
      companyInfo: { fontSize: 8, color: '#6b7280' },
      docTitle: { fontSize: 18, bold: true, color: '#111827' },
      docNumber: { fontSize: 9, color: '#6b7280', margin: [0, 4, 0, 0] },
      tableHeader: {
        fontSize: 8,
        bold: true,
        color: '#ffffff',
        margin: [0, 5, 0, 5],
      },
      summaryLabel: { fontSize: 9, color: '#6b7280' },
      summaryValue: { fontSize: 9, color: '#111827' },
      summaryLabelBold: { fontSize: 11, bold: true, color: '#111827' },
      summaryValueBold: { fontSize: 11, bold: true, color: '#111827' },
    },
    defaultStyle: {
      font: 'Helvetica',
    },
  };
}
