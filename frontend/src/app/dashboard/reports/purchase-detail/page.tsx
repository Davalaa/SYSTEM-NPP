'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import api, { downloadExcel, downloadPdf } from '@/lib/api';

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const QUICK_RANGES = [
  { label: '1 Bulan', months: 1 },
  { label: '3 Bulan', months: 3 },
  { label: '6 Bulan', months: 6 },
  { label: '12 Bulan', months: 12 },
];

function getDateRange(months: number) {
  const to = new Date();
  const from = new Date();
  from.setMonth(from.getMonth() - months);
  return {
    from: from.toISOString().split('T')[0],
    to: to.toISOString().split('T')[0],
  };
}

interface PurchaseDetailSummary {
  totalBills: number;
  summary: {
    totalItems: number;
    totalQuantity: number;
    subtotal: number;
    discount: number;
    tax: number;
    grandTotal: number;
  };
  range: { from: string | null; to: string | null };
}

export default function PurchaseDetailReportPage() {
  const [data, setData] = useState<PurchaseDetailSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [activeQuick, setActiveQuick] = useState<number | null>(null);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const fetchReport = useCallback(async (fromDate?: string, toDate?: string) => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (fromDate) params.from = new Date(fromDate).toISOString();
      if (toDate) {
        const t = new Date(toDate);
        t.setHours(23, 59, 59, 999);
        params.to = t.toISOString();
      }
      const res = await api.get('/reports/purchase-detail', { params });
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const handleQuick = (months: number) => {
    const r = getDateRange(months);
    setFrom(r.from);
    setTo(r.to);
    setActiveQuick(months);
    fetchReport(r.from, r.to);
  };

  const handleCustomFilter = () => {
    setActiveQuick(null);
    fetchReport(from, to);
  };

  const handleReset = () => {
    setFrom('');
    setTo('');
    setActiveQuick(null);
    fetchReport();
  };

  const exportParams = () => {
    const params: Record<string, string> = {};
    if (data?.range.from) params.from = data.range.from;
    if (data?.range.to) params.to = data.range.to;
    return params;
  };

  const handleExport = async (type: 'pdf' | 'excel') => {
    setExporting(type);
    try {
      const qs = new URLSearchParams(exportParams()).toString();
      if (type === 'pdf') {
        await downloadPdf(
          `/reports/purchase-detail/pdf?${qs}`,
          'laporan-pembelian-detail.pdf',
        );
      } else {
        await downloadExcel(
          `/reports/purchase-detail/excel?${qs}`,
          'laporan-pembelian-detail.xlsx',
        );
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div>
      <Header title="Laporan Pembelian Detail" />
      <div className="space-y-6 p-6">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-700">Filter Periode</p>
            <div className="flex gap-2">
              <button
                onClick={() => handleExport('pdf')}
                disabled={!data || exporting !== null}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                {exporting === 'pdf' ? 'Mengunduh...' : '📄 Export PDF'}
              </button>
              <button
                onClick={() => handleExport('excel')}
                disabled={!data || exporting !== null}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                {exporting === 'excel' ? 'Mengunduh...' : '📊 Export Excel'}
              </button>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {QUICK_RANGES.map((r) => (
              <button
                key={r.months}
                onClick={() => handleQuick(r.months)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  activeQuick === r.months
                    ? 'bg-blue-600 text-white shadow'
                    : 'border border-gray-300 bg-white text-gray-600 hover:border-blue-400 hover:text-blue-600'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs text-gray-500">Dari Tanggal</label>
              <input
                type="date"
                value={from}
                onChange={(e) => { setFrom(e.target.value); setActiveQuick(null); }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">Sampai Tanggal</label>
              <input
                type="date"
                value={to}
                onChange={(e) => { setTo(e.target.value); setActiveQuick(null); }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
              />
            </div>
            <button
              onClick={handleCustomFilter}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Tampilkan
            </button>
            <button
              onClick={handleReset}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              Reset
            </button>
          </div>
        </div>

        {loading && (
          <div className="py-12 text-center text-sm text-gray-400">Memuat laporan...</div>
        )}

        {!loading && data && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-gray-500">Jumlah Faktur</p>
                <p className="mt-1 text-2xl font-bold text-gray-800">{data.totalBills}</p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-gray-500">Jumlah Item / Qty</p>
                <p className="mt-1 text-2xl font-bold text-gray-800">
                  {data.summary.totalItems} / {data.summary.totalQuantity}
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-gray-500">Periode</p>
                <p className="mt-1 text-sm font-semibold text-gray-700">
                  {data.range.from
                    ? `${fmtDate(data.range.from)} – ${data.range.to ? fmtDate(data.range.to) : 'sekarang'}`
                    : 'Semua Waktu'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <p className="mb-3 text-sm font-semibold text-gray-700">Ringkasan Nilai</p>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-xs text-gray-500">Subtotal</p>
                  <p className="font-semibold text-gray-900">{fmt(data.summary.subtotal)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Diskon</p>
                  <p className="font-semibold text-gray-900">{fmt(data.summary.discount)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Pajak</p>
                  <p className="font-semibold text-gray-900">{fmt(data.summary.tax)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total Akhir</p>
                  <p className="font-bold text-blue-700">{fmt(data.summary.grandTotal)}</p>
                </div>
              </div>
            </div>

            <p className="text-center text-xs text-gray-400">
              Rincian per faktur &amp; per item (termasuk batch &amp; ED) tersedia lengkap di file PDF/Excel yang diunduh.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
