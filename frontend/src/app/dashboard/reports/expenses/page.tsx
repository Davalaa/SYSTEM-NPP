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
  { label: '9 Bulan', months: 9 },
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

interface ExpenseItem {
  id: string;
  refNo: string;
  description: string;
  amount: number;
  date: string;
  method: string | null;
  createdBy: string;
}

interface ExpenseCategory {
  key: string;
  label: string;
  icon: string;
  total: number;
  count: number;
  items: ExpenseItem[];
}

interface ExpenseReport {
  grandTotal: number;
  totalTransactions: number;
  categories: ExpenseCategory[];
  range: { from: string | null; to: string | null };
}

export default function ExpensesReportPage() {
  const [data, setData] = useState<ExpenseReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [activeQuick, setActiveQuick] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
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
      const res = await api.get('/reports/expenses', { params });
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Tampilkan semua data pada load pertama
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

  const toggleExpand = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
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
        await downloadPdf(`/reports/expenses/pdf?${qs}`, 'laporan-pengeluaran.pdf');
      } else {
        await downloadExcel(`/reports/expenses/excel?${qs}`, 'laporan-pengeluaran.xlsx');
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  const categoryColors: Record<string, { bg: string; border: string; text: string; badge: string }> = {
    vendor_payment: {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      text: 'text-blue-800',
      badge: 'bg-blue-100 text-blue-700',
    },
    payroll: {
      bg: 'bg-purple-50',
      border: 'border-purple-200',
      text: 'text-purple-800',
      badge: 'bg-purple-100 text-purple-700',
    },
    manual_expense: {
      bg: 'bg-orange-50',
      border: 'border-orange-200',
      text: 'text-orange-800',
      badge: 'bg-orange-100 text-orange-700',
    },
  };

  return (
    <div>
      <Header title="Laporan Pengeluaran" />
      <div className="space-y-6 p-6">

        {/* Filter Section */}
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

          {/* Quick Buttons */}
          <div className="mb-4 flex flex-wrap gap-2">
            {QUICK_RANGES.map((r) => (
              <button
                key={r.months}
                onClick={() => handleQuick(r.months)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  activeQuick === r.months
                    ? 'bg-red-600 text-white shadow'
                    : 'border border-gray-300 bg-white text-gray-600 hover:border-red-400 hover:text-red-600'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Custom date range */}
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs text-gray-500">Dari Tanggal</label>
              <input
                type="date"
                value={from}
                onChange={(e) => { setFrom(e.target.value); setActiveQuick(null); }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">Sampai Tanggal</label>
              <input
                type="date"
                value={to}
                onChange={(e) => { setTo(e.target.value); setActiveQuick(null); }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-400 focus:outline-none"
              />
            </div>
            <button
              onClick={handleCustomFilter}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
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
            {/* Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-gray-500">Total Pengeluaran</p>
                <p className="mt-1 text-2xl font-bold text-red-600">{fmt(data.grandTotal)}</p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-gray-500">Jumlah Transaksi</p>
                <p className="mt-1 text-2xl font-bold text-gray-800">{data.totalTransactions}</p>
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

            {/* Category Breakdown */}
            <div className="space-y-4">
              {data.categories.map((cat) => {
                const colors = categoryColors[cat.key] ?? {
                  bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-800', badge: 'bg-gray-100 text-gray-700',
                };
                const pct = data.grandTotal > 0 ? (cat.total / data.grandTotal) * 100 : 0;
                const isOpen = expanded[cat.key] ?? false;

                return (
                  <div key={cat.key} className={`rounded-xl border ${colors.border} bg-white shadow-sm`}>
                    {/* Category Header */}
                    <div
                      className={`flex cursor-pointer items-center justify-between rounded-t-xl px-5 py-4 ${colors.bg}`}
                      onClick={() => toggleExpand(cat.key)}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{cat.icon}</span>
                        <div>
                          <p className={`font-semibold ${colors.text}`}>{cat.label}</p>
                          <p className="text-xs text-gray-500">{cat.count} transaksi</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className={`font-bold ${colors.text}`}>{fmt(cat.total)}</p>
                          <p className="text-xs text-gray-500">{pct.toFixed(1)}% dari total</p>
                        </div>
                        <span className="text-gray-400">{isOpen ? '▲' : '▼'}</span>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="h-1 w-full bg-gray-100">
                      <div
                        className="h-1 rounded bg-red-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Detail Table */}
                    {isOpen && (
                      <div className="overflow-x-auto">
                        {cat.items.length === 0 ? (
                          <div className="py-8 text-center text-sm text-gray-400">Tidak ada data</div>
                        ) : (
                          <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                              <tr>
                                <th className="px-4 py-3">No. Referensi</th>
                                <th className="px-4 py-3">Keterangan</th>
                                <th className="px-4 py-3">Tanggal</th>
                                <th className="px-4 py-3">Metode</th>
                                <th className="px-4 py-3">Dibuat Oleh</th>
                                <th className="px-4 py-3 text-right">Jumlah</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {cat.items.map((item) => (
                                <tr key={item.id} className="hover:bg-gray-50">
                                  <td className="px-4 py-3 font-mono text-xs font-medium text-gray-700">
                                    {item.refNo}
                                  </td>
                                  <td className="px-4 py-3 text-gray-700">{item.description}</td>
                                  <td className="px-4 py-3 text-xs text-gray-500">
                                    {fmtDate(item.date)}
                                  </td>
                                  <td className="px-4 py-3">
                                    {item.method ? (
                                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${colors.badge}`}>
                                        {item.method.replace('_', ' ')}
                                      </span>
                                    ) : '-'}
                                  </td>
                                  <td className="px-4 py-3 text-xs text-gray-500">{item.createdBy}</td>
                                  <td className="px-4 py-3 text-right font-semibold text-red-600">
                                    {fmt(item.amount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot className="bg-gray-50">
                              <tr>
                                <td colSpan={5} className="px-4 py-3 text-right text-sm font-bold text-gray-700">
                                  Total {cat.label}
                                </td>
                                <td className="px-4 py-3 text-right text-sm font-bold text-red-700">
                                  {fmt(cat.total)}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Grand Total Footer */}
            <div className="rounded-xl border border-red-200 bg-red-50 px-6 py-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-red-700">Total Keseluruhan Pengeluaran</p>
                <p className="text-xl font-bold text-red-700">{fmt(data.grandTotal)}</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
