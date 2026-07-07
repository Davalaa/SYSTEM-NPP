'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import AgingSummaryCards from '../_components/AgingSummaryCards';
import api, { downloadExcel, downloadPdf } from '@/lib/api';
import type { ArAgingResponse } from '@/lib/types';

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

function BucketCell({ value }: { value: number }) {
  if (value === 0) return <span className="text-gray-300">-</span>;
  return <span>{formatRupiah(value)}</span>;
}

export default function ArAgingPage() {
  const [data, setData] = useState<ArAgingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'customer' | 'detail'>('customer');
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const handleExport = async (type: 'pdf' | 'excel') => {
    setExporting(type);
    try {
      if (type === 'pdf') {
        await downloadPdf('/reports/ar-aging/pdf', 'laporan-ar-aging.pdf');
      } else {
        await downloadExcel('/reports/ar-aging/excel', 'laporan-ar-aging.xlsx');
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  useEffect(() => {
    api.get('/reports/ar-aging').then((res) => setData(res.data)).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div>
        <Header title="AR Aging — Piutang" />
        <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div>
        <Header title="AR Aging — Piutang" />
        <div className="p-6 text-sm text-red-500">Gagal memuat data.</div>
      </div>
    );
  }

  return (
    <div>
      <Header title="AR Aging — Piutang" />
      <div className="p-6">
        <AgingSummaryCards summary={data.summary} />

        <div className="mb-4 flex items-center justify-between">
          <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
            Total Piutang Belum Lunas: <span className="font-bold">{formatRupiah(data.summary.total)}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setView('customer')}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                view === 'customer' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              Per Customer
            </button>
            <button
              onClick={() => setView('detail')}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                view === 'detail' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              Per Invoice
            </button>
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
        </div>

        {view === 'customer' ? (
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3 text-right">Current</th>
                  <th className="px-4 py-3 text-right">1-30 Hari</th>
                  <th className="px-4 py-3 text-right">31-60 Hari</th>
                  <th className="px-4 py-3 text-right">61-90 Hari</th>
                  <th className="px-4 py-3 text-right">&gt;90 Hari</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.byCustomer.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                      Tidak ada piutang belum lunas.
                    </td>
                  </tr>
                ) : (
                  data.byCustomer.map((c) => (
                    <tr key={c.customerId} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{c.customerName}</td>
                      <td className="px-4 py-3 text-right text-gray-900"><BucketCell value={c.current} /></td>
                      <td className="px-4 py-3 text-right text-yellow-700"><BucketCell value={c.days1to30} /></td>
                      <td className="px-4 py-3 text-right text-orange-700"><BucketCell value={c.days31to60} /></td>
                      <td className="px-4 py-3 text-right text-red-600"><BucketCell value={c.days61to90} /></td>
                      <td className="px-4 py-3 text-right font-semibold text-red-700"><BucketCell value={c.daysOver90} /></td>
                      <td className="px-4 py-3 text-right font-bold text-gray-900">{formatRupiah(c.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3">No. Invoice</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Jatuh Tempo</th>
                  <th className="px-4 py-3 text-right">Hari Terlambat</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.details.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                      Tidak ada piutang belum lunas.
                    </td>
                  </tr>
                ) : (
                  data.details.map((d) => (
                    <tr key={d.invoiceId} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">{d.invoiceNo}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">{d.customerName}</td>
                      <td className="px-4 py-3 text-gray-500">
                        {d.dueDate ? new Date(d.dueDate).toLocaleDateString('id-ID') : '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {d.daysOverdue > 0 ? (
                          <span className={`font-medium ${
                            d.daysOverdue > 90 ? 'text-red-700' :
                            d.daysOverdue > 60 ? 'text-red-500' :
                            d.daysOverdue > 30 ? 'text-orange-600' : 'text-yellow-600'
                          }`}>
                            {d.daysOverdue} hari
                          </span>
                        ) : (
                          <span className="text-green-600">Belum jatuh tempo</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-900">
                        {formatRupiah(d.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}