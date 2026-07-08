'use client';

import { useState } from 'react';
import { downloadExcel, downloadPdf } from '@/lib/api';

interface Props {
  baseUrl: string; // contoh: '/customers' -> GET /customers/export/pdf
  filename: string; // contoh: 'daftar-customer'
}

export default function ExportButtons({ baseUrl, filename }: Props) {
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const handleExport = async (type: 'pdf' | 'excel') => {
    setExporting(type);
    try {
      if (type === 'pdf') {
        await downloadPdf(`${baseUrl}/export/pdf`, `${filename}.pdf`);
      } else {
        await downloadExcel(`${baseUrl}/export/excel`, `${filename}.xlsx`);
      }
    } catch {
      alert('Gagal mengunduh file');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex gap-2">
      <button
        onClick={() => handleExport('pdf')}
        disabled={exporting !== null}
        className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
      >
        {exporting === 'pdf' ? 'Mengunduh...' : '📄 Export PDF'}
      </button>
      <button
        onClick={() => handleExport('excel')}
        disabled={exporting !== null}
        className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
      >
        {exporting === 'excel' ? 'Mengunduh...' : '📊 Export Excel'}
      </button>
    </div>
  );
}
