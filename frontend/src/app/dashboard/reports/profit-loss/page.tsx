'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api, { downloadExcel, downloadPdf } from '@/lib/api';

interface ProfitLossResponse {
  range: { from: string | null; to: string | null };
  revenue: number;
  cogs: number;
  grossProfit: number;
  marginPercent: number;
  operatingExpenses: {
    payroll: number;
    manualExpenseByCategory: Record<string, number>;
    total: number;
  };
  otherIncome: {
    manualIncomeByCategory: Record<string, number>;
    total: number;
  };
  netProfit: number;
  netMarginPercent: number;
  totalInvoices: number;
}

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

const categoryLabels: Record<string, string> = {
  FEE_MARKETING: 'Fee Marketing',
  BIAYA_OPERASIONAL: 'Biaya Operasional',
  BIAYA_ADMINISTRASI: 'Biaya Administrasi',
  PPN: 'PPN',
  BIAYA_LAINNYA: 'Biaya Lainnya',
};

const incomeCategoryLabels: Record<string, string> = {
  PPN: 'PPN (Refund/Kelebihan Bayar)',
  BUNGA_BANK: 'Pendapatan Bunga Bank',
  REFUND_VENDOR: 'Refund dari Vendor',
  PENDAPATAN_LAINNYA: 'Pendapatan Lainnya',
};

export default function ProfitLossPage() {
  const [data, setData] = useState<ProfitLossResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const fetchData = () => {
    setLoading(true);
    api
      .get('/reports/profit-loss', { params: { from: from || undefined, to: to || undefined } })
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExport = async (type: 'pdf' | 'excel') => {
    setExporting(type);
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const qs = params.toString() ? `?${params.toString()}` : '';
      if (type === 'pdf') {
        await downloadPdf(`/reports/profit-loss/pdf${qs}`, 'laporan-laba-rugi.pdf');
      } else {
        await downloadExcel(`/reports/profit-loss/excel${qs}`, 'laporan-laba-rugi.xlsx');
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div>
      <Header title="Laba Rugi & Margin" />
      <div className="p-6">
        <div className="mb-4 flex items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Dari Tanggal</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Sampai Tanggal</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            onClick={fetchData}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Terapkan
          </button>
          <div className="ml-auto flex gap-2">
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

        {loading || !data ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2 rounded-xl border border-gray-200 bg-white p-5">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-2 text-gray-600">Pendapatan Penjualan</td>
                    <td className="py-2 text-right font-medium text-gray-900">{formatRupiah(data.revenue)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-gray-600">HPP (Harga Pokok Penjualan)</td>
                    <td className="py-2 text-right text-red-600">- {formatRupiah(data.cogs)}</td>
                  </tr>
                  <tr className="border-t-2 border-gray-300">
                    <td className="py-2 font-semibold text-gray-900">Laba Kotor</td>
                    <td className="py-2 text-right font-semibold text-gray-900">{formatRupiah(data.grossProfit)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-gray-600">Beban Payroll</td>
                    <td className="py-2 text-right text-red-600">- {formatRupiah(data.operatingExpenses?.payroll || 0)}</td>
                  </tr>
                  {Object.entries(data.operatingExpenses?.manualExpenseByCategory || {}).map(([cat, amount]) => (
                    <tr key={cat}>
                      <td className="py-2 text-gray-600">Beban {categoryLabels[cat] ?? cat}</td>
                      <td className="py-2 text-right text-red-600">- {formatRupiah(amount as number)}</td>
                    </tr>
                  ))}
                  {Object.entries(data.otherIncome?.manualIncomeByCategory || {}).map(([cat, amount]) => (
                    <tr key={cat}>
                      <td className="py-2 text-gray-600">{incomeCategoryLabels[cat] ?? cat}</td>
                      <td className="py-2 text-right text-green-600">+ {formatRupiah(amount as number)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-gray-300">
                    <td className="py-3 text-lg font-bold text-gray-900">LABA BERSIH</td>
                    <td className={`py-3 text-right text-lg font-bold ${data.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatRupiah(data.netProfit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-xs text-gray-500">Margin Kotor</p>
                <p className="mt-1 text-2xl font-bold text-blue-600">{data.marginPercent.toFixed(1)}%</p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-xs text-gray-500">Margin Bersih</p>
                <p className={`mt-1 text-2xl font-bold ${data.netMarginPercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {data.netMarginPercent.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-xs text-gray-500">Total Invoice (periode)</p>
                <p className="mt-1 text-2xl font-bold text-gray-900">{data.totalInvoices}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
