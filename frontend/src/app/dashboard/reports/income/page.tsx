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

interface IncomeItem {
  id: string;
  refNo: string;
  invoiceNo: string;
  salesOrderNo: string;
  amount: number;
  date: string;
  method: string;
  createdBy: string;
}

interface CustomerGroup {
  customerId: string;
  customerName: string;
  total: number;
  count: number;
  items: IncomeItem[];
}

interface IncomeReport {
  grandTotal: number;
  totalTransactions: number;
  byCustomer: CustomerGroup[];
  range: { from: string | null; to: string | null };
}

const METHOD_LABELS: Record<string, string> = {
  CASH: 'Tunai',
  BANK_TRANSFER: 'Transfer Bank',
  GIRO: 'Giro',
  OTHER: 'Lainnya',
};

export default function IncomeReportPage() {
  const [data, setData] = useState<IncomeReport | null>(null);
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
      const res = await api.get('/reports/income', { params });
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

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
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
      const params = exportParams();
      const qs = new URLSearchParams(params).toString();
      if (type === 'pdf') {
        await downloadPdf(`/reports/income/pdf?${qs}`, 'laporan-pemasukan.pdf');
      } else {
        await downloadExcel(`/reports/income/excel?${qs}`, 'laporan-pemasukan.xlsx');
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div>
      <Header title="Laporan Pemasukan" />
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

          <div className="mb-4 flex flex-wrap gap-2">
            {QUICK_RANGES.map((r) => (
              <button
                key={r.months}
                onClick={() => handleQuick(r.months)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  activeQuick === r.months
                    ? 'bg-green-600 text-white shadow'
                    : 'border border-gray-300 bg-white text-gray-600 hover:border-green-400 hover:text-green-600'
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
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">Sampai Tanggal</label>
              <input
                type="date"
                value={to}
                onChange={(e) => { setTo(e.target.value); setActiveQuick(null); }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-400 focus:outline-none"
              />
            </div>
            <button
              onClick={handleCustomFilter}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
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
                <p className="text-xs text-gray-500">Total Pemasukan</p>
                <p className="mt-1 text-2xl font-bold text-green-600">{fmt(data.grandTotal)}</p>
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

            {/* By Customer Breakdown */}
            {data.byCustomer.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
                <p className="text-gray-400">Belum ada data pemasukan pada periode ini.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-gray-600">Rincian per Customer</p>
                {data.byCustomer
                  .sort((a, b) => b.total - a.total)
                  .map((cust) => {
                    const pct = data.grandTotal > 0 ? (cust.total / data.grandTotal) * 100 : 0;
                    const isOpen = expanded[cust.customerId] ?? false;

                    return (
                      <div key={cust.customerId} className="rounded-xl border border-green-200 bg-white shadow-sm">
                        {/* Customer Header */}
                        <div
                          className="flex cursor-pointer items-center justify-between rounded-t-xl bg-green-50 px-5 py-4"
                          onClick={() => toggleExpand(cust.customerId)}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-xl">👥</span>
                            <div>
                              <p className="font-semibold text-green-800">{cust.customerName}</p>
                              <p className="text-xs text-gray-500">{cust.count} pembayaran</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className="font-bold text-green-700">{fmt(cust.total)}</p>
                              <p className="text-xs text-gray-500">{pct.toFixed(1)}% dari total</p>
                            </div>
                            <span className="text-gray-400">{isOpen ? '▲' : '▼'}</span>
                          </div>
                        </div>

                        {/* Progress bar */}
                        <div className="h-1 w-full bg-gray-100">
                          <div
                            className="h-1 rounded bg-green-400 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        {/* Detail Table */}
                        {isOpen && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                                <tr>
                                  <th className="px-4 py-3">No. Payment</th>
                                  <th className="px-4 py-3">No. Invoice</th>
                                  <th className="px-4 py-3">No. SO</th>
                                  <th className="px-4 py-3">Tanggal</th>
                                  <th className="px-4 py-3">Metode</th>
                                  <th className="px-4 py-3">Dibuat Oleh</th>
                                  <th className="px-4 py-3 text-right">Jumlah</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {cust.items.map((item) => (
                                  <tr key={item.id} className="hover:bg-gray-50">
                                    <td className="px-4 py-3 font-mono text-xs font-medium text-gray-700">
                                      {item.refNo}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-gray-600">{item.invoiceNo}</td>
                                    <td className="px-4 py-3 text-xs text-gray-600">{item.salesOrderNo}</td>
                                    <td className="px-4 py-3 text-xs text-gray-500">
                                      {fmtDate(item.date)}
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                                        {METHOD_LABELS[item.method] ?? item.method}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-gray-500">{item.createdBy}</td>
                                    <td className="px-4 py-3 text-right font-semibold text-green-600">
                                      {fmt(item.amount)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot className="bg-gray-50">
                                <tr>
                                  <td colSpan={6} className="px-4 py-3 text-right text-sm font-bold text-gray-700">
                                    Total {cust.customerName}
                                  </td>
                                  <td className="px-4 py-3 text-right text-sm font-bold text-green-700">
                                    {fmt(cust.total)}
                                  </td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Grand Total Footer */}
            <div className="rounded-xl border border-green-200 bg-green-50 px-6 py-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-green-700">Total Keseluruhan Pemasukan</p>
                <p className="text-xl font-bold text-green-700">{fmt(data.grandTotal)}</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
