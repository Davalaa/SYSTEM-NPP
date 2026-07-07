'use client';

import { useEffect, useState, useCallback } from 'react';
import api, { downloadExcel, downloadPdf } from '@/lib/api';
import type { CashflowProjection, MonthlyCashflow } from '@/lib/types';

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

const MONTHS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agt','Sep','Okt','Nov','Des'];

export default function CashflowPage() {
  const [projection, setProjection] = useState<CashflowProjection | null>(null);
  const [monthly, setMonthly] = useState<MonthlyCashflow[]>([]);
  const [summary, setSummary] = useState<{ totalIn: number; totalOut: number; currentBalance: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(new Date().getFullYear());
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const handleExport = async (type: 'pdf' | 'excel') => {
    setExporting(type);
    try {
      if (type === 'pdf') {
        await downloadPdf(
          `/accounting/cashflow/pdf?year=${year}`,
          `laporan-cashflow-${year}.pdf`,
        );
      } else {
        await downloadExcel(
          `/accounting/cashflow/excel?year=${year}`,
          `laporan-cashflow-${year}.xlsx`,
        );
      }
    } catch {
      alert('Gagal mengunduh laporan cashflow');
    } finally {
      setExporting(null);
    }
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, monthRes, sumRes] = await Promise.all([
        api.get('/accounting/cashflow/projection'),
        api.get('/accounting/cashflow/monthly', { params: { year } }),
        api.get('/accounting/cashflow/summary'),
      ]);
      setProjection(projRes.data);
      setMonthly(monthRes.data);
      setSummary(sumRes.data);
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const maxBarValue = Math.max(...monthly.map((m) => Math.max(m.cashIn, m.cashOut)), 1);

  return (
    <div>
      {/* Header */}
      <div className="border-b bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-gray-900">Cashflow Intelligence</h1>
        <p className="text-sm text-gray-500 mt-0.5">Analisis arus kas dan prediksi 30 hari ke depan</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-32 text-sm text-gray-400">
          Memuat data...
        </div>
      ) : (
        <div className="p-6 space-y-6">

          {/* ── Summary Cards ── */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total Cash In</p>
              <p className="mt-2 text-2xl font-bold text-green-600">{fmt(summary?.totalIn ?? 0)}</p>
              <p className="mt-1 text-xs text-gray-400">Semua pembayaran diterima</p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total Cash Out</p>
              <p className="mt-2 text-2xl font-bold text-red-500">{fmt(summary?.totalOut ?? 0)}</p>
              <p className="mt-1 text-xs text-gray-400">Vendor + gaji + pengeluaran</p>
            </div>
            <div className={`rounded-xl border p-5 shadow-sm ${
              (summary?.currentBalance ?? 0) >= 0
                ? 'border-blue-200 bg-blue-50'
                : 'border-red-200 bg-red-50'
            }`}>
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Saldo Saat Ini</p>
              <p className={`mt-2 text-2xl font-bold ${
                (summary?.currentBalance ?? 0) >= 0 ? 'text-blue-700' : 'text-red-600'
              }`}>
                {fmt(summary?.currentBalance ?? 0)}
              </p>
              <p className="mt-1 text-xs text-gray-400">Cash In - Cash Out</p>
            </div>
          </div>

          {/* ── Peringatan Cashflow ── */}
          {projection && projection.warnings.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5">
              <div className="flex items-start gap-3">
                <span className="text-2xl">⚠️</span>
                <div className="flex-1">
                  <h3 className="font-semibold text-red-800">Peringatan Cashflow</h3>
                  <p className="text-sm text-red-700 mt-1">
                    Saldo diperkirakan minus pada {projection.warnings.length} hari dalam 30 hari ke depan:
                  </p>
                  <div className="mt-3 space-y-1">
                    {projection.warnings.slice(0, 5).map((w) => (
                      <div key={w.date} className="flex items-center justify-between rounded-lg bg-white/60 px-3 py-2 text-sm">
                        <span className="font-medium text-red-800">
                          {new Date(w.date).toLocaleDateString('id-ID', {
                            weekday: 'long', day: 'numeric', month: 'long',
                          })}
                        </span>
                        <span className="font-bold text-red-600">{fmt(w.balance)}</span>
                      </div>
                    ))}
                    {projection.warnings.length > 5 && (
                      <p className="text-xs text-red-600 px-3">
                        ...dan {projection.warnings.length - 5} hari lainnya
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {projection && projection.warnings.length === 0 && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 flex items-center gap-3">
              <span className="text-2xl">✅</span>
              <div>
                <p className="font-medium text-green-800">Cashflow 30 Hari Aman</p>
                <p className="text-sm text-green-700">Tidak ada prediksi saldo minus dalam 30 hari ke depan</p>
              </div>
            </div>
          )}

          {/* ── Proyeksi 30 Hari ── */}
          {projection && (
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-gray-900 mb-4">Proyeksi Saldo 30 Hari</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-gray-500 border-b">
                      <th className="py-2 text-left font-medium">Tanggal</th>
                      <th className="py-2 text-right font-medium text-green-600">Cash In</th>
                      <th className="py-2 text-right font-medium text-red-500">Cash Out</th>
                      <th className="py-2 text-right font-medium">Saldo Proyeksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {projection.projection.map((day) => (
                      <tr
                        key={day.date}
                        className={`${day.isNegative ? 'bg-red-50' : 'hover:bg-gray-50'}`}
                      >
                        <td className="py-2 text-gray-600">
                          {new Date(day.date).toLocaleDateString('id-ID', {
                            day: 'numeric', month: 'short',
                          })}
                          {day.isNegative && (
                            <span className="ml-1.5 text-red-500">⚠</span>
                          )}
                        </td>
                        <td className="py-2 text-right text-green-600">
                          {day.cashIn > 0 ? `+${fmt(day.cashIn)}` : '-'}
                        </td>
                        <td className="py-2 text-right text-red-500">
                          {day.cashOut > 0 ? `-${fmt(day.cashOut)}` : '-'}
                        </td>
                        <td className={`py-2 text-right font-semibold ${
                          day.isNegative ? 'text-red-600' : 'text-gray-900'
                        }`}>
                          {fmt(day.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Grafik Bulanan ── */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-900">Cash In vs Cash Out Bulanan</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setYear((y) => y - 1)}
                  className="rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100"
                >
                  ‹
                </button>
                <span className="text-sm font-medium text-gray-700">{year}</span>
                <button
                  onClick={() => setYear((y) => y + 1)}
                  className="rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100"
                >
                  ›
                </button>
                <button
                  onClick={() => handleExport('pdf')}
                  disabled={exporting !== null}
                  className="ml-2 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  {exporting === 'pdf' ? 'Mengunduh...' : '📄 Export PDF'}
                </button>
                <button
                  onClick={() => handleExport('excel')}
                  disabled={exporting !== null}
                  className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  {exporting === 'excel' ? 'Mengunduh...' : '📊 Export Excel'}
                </button>
              </div>
            </div>

            {/* Bar chart manual */}
            <div className="flex items-end gap-2 h-48 mt-2">
              {monthly.map((m) => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex gap-0.5 items-end" style={{ height: 160 }}>
                    <div
                      className="flex-1 bg-green-400 rounded-t-sm min-h-[2px] transition-all"
                      style={{ height: `${(m.cashIn / maxBarValue) * 100}%` }}
                      title={`Cash In: ${fmt(m.cashIn)}`}
                    />
                    <div
                      className="flex-1 bg-red-400 rounded-t-sm min-h-[2px] transition-all"
                      style={{ height: `${(m.cashOut / maxBarValue) * 100}%` }}
                      title={`Cash Out: ${fmt(m.cashOut)}`}
                    />
                  </div>
                  <span className="text-xs text-gray-400">{MONTHS[m.month - 1]}</span>
                  {m.net !== 0 && (
                    <span className={`text-xs font-medium ${m.net >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {m.net >= 0 ? '+' : ''}{(m.net / 1_000_000).toFixed(1)}jt
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-3 flex gap-4 justify-end text-xs text-gray-500">
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-green-400" /> Cash In</span>
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-red-400" /> Cash Out</span>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
