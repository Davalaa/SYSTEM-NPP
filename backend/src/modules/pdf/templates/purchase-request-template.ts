import type { TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { buildCompanyHeader, type CompanyInfo } from './company-header';

interface PRItem {
  quantity: number;
  note: string | null;
  product: { code: string; name: string; unit: string };
}

interface PurchaseRequestData {
  requestNo: string;
  createdAt: Date;
  status: string;
  requestedBy: { name: string } | null;
  approvedBy: { name: string } | null;
  approvedAt: Date | null;
  note: string | null;
  items: PRItem[];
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
  WAITING_APPROVAL: { text: 'MENUNGGU APPROVAL', color: '#d97706' },
  APPROVED: { text: 'DISETUJUI', color: '#16a34a' },
  REJECTED: { text: 'DITOLAK', color: '#dc2626' },
  CONVERTED: { text: 'DIKONVERSI KE PO', color: '#2563eb' },
  CANCELLED: { text: 'DIBATALKAN', color: '#dc2626' },
};

export function buildPurchaseRequestPdf(
  company: CompanyInfo | null | undefined,
  pr: PurchaseRequestData,
): TDocumentDefinitions {
  const itemRows: TableCell[][] = pr.items.map((item, index) => [
    { text: String(index + 1), alignment: 'center' },
    { text: item.product.code, fontSize: 9 },
    { text: item.product.name, fontSize: 9 },
    { text: String(item.quantity), alignment: 'center', fontSize: 9 },
    { text: item.product.unit, alignment: 'center', fontSize: 9 },
    { text: item.note ?? '-', fontSize: 8, color: '#6b7280' },
  ]);

  const status = statusLabel[pr.status] ?? statusLabel.DRAFT;

  return {
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],

    content: [
      ...buildCompanyHeader(company, 'PURCHASE REQUEST', pr.requestNo),

      {
        margin: [0, 16, 0, 0],
        columns: [
          {
            width: '*',
            stack: [
              {
                text: [
                  { text: 'Tanggal: ', style: 'label' },
                  { text: formatDate(pr.createdAt), style: 'value' },
                ],
              },
              {
                text: [
                  { text: 'Diminta Oleh: ', style: 'label' },
                  { text: pr.requestedBy?.name ?? '-', style: 'value' },
                ],
                margin: [0, 2, 0, 0],
              },
              ...(pr.approvedBy
                ? [
                    {
                      text: [
                        { text: 'Disetujui Oleh: ', style: 'label' },
                        {
                          text: `${pr.approvedBy.name} (${formatDate(pr.approvedAt)})`,
                          style: 'value',
                        },
                      ],
                      margin: [0, 2, 0, 0] as [number, number, number, number],
                    },
                  ]
                : []),
            ],
          },
          {
            width: 'auto',
            stack: [
              {
                text: status.text,
                bold: true,
                fontSize: 11,
                color: status.color,
                alignment: 'right',
              },
            ],
          },
        ],
      },

      {
        margin: [0, 20, 0, 0],
        table: {
          headerRows: 1,
          widths: [25, 60, '*', 45, 55, '*'],
          body: [
            [
              { text: 'No', style: 'tableHeader', alignment: 'center' },
              { text: 'Kd Item', style: 'tableHeader' },
              { text: 'Nama Item', style: 'tableHeader' },
              { text: 'Jumlah', style: 'tableHeader', alignment: 'center' },
              { text: 'Satuan', style: 'tableHeader', alignment: 'center' },
              { text: 'Catatan', style: 'tableHeader' },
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

      ...(pr.note
        ? [
            {
              margin: [0, 20, 0, 0] as [number, number, number, number],
              text: [{ text: 'Catatan: ', bold: true }, pr.note],
              fontSize: 9,
            },
          ]
        : []),

      {
        margin: [0, 40, 0, 0],
        text: 'Dokumen ini dibuat secara otomatis oleh sistem NPP Business Operating System.',
        fontSize: 8,
        color: '#9ca3af',
        alignment: 'center',
      },
    ],

    styles: {
      companyName: { fontSize: 13, bold: true, color: '#111827' },
      companyInfo: { fontSize: 8, color: '#6b7280' },
      docTitle: { fontSize: 18, bold: true, color: '#111827' },
      docNumber: { fontSize: 9, color: '#6b7280', margin: [0, 4, 0, 0] },
      tableHeader: {
        fontSize: 9,
        bold: true,
        color: '#ffffff',
        margin: [0, 5, 0, 5],
      },
      label: { fontSize: 9, color: '#6b7280' },
      value: { fontSize: 9, color: '#111827' },
    },

    defaultStyle: {
      font: 'Helvetica',
    },
  };
}
