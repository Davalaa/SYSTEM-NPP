'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api, { downloadExcel, downloadPdf } from '@/lib/api';

interface BalanceSheetResponse {
  asOfDate: string;
  assets: {
    cash: number;
    accountsReceivable: number;
    inventoryValue: number;
    total: number;
  };
  liabilities: {
    accountsPayable: number;
    total: number;
  };
  equity: {
    retainedEarnings: number;
    total: number;
  };
  totalLiabilitiesAndEquity: number;
}

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function BalanceSheetPage() {
  const [data, setData] = useState<BalanceSheetResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const fetchData = () => {
    setLoading(true);
    api
      .get('/reports/balance-sheet', { params: { asOfDate: asOfDate || undefined } })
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
      const qs = asOfDate ? `?asOfDate=${asOfDate}` : '';
      if (type === 'pdf') {
        await downloadPdf(`/reports/balance-sheet/pdf${qs}`, 'neraca.pdf');
      } else {
        await downloadExcel(`/reports/balance-sheet/excel${qs}`, 'neraca.xlsx');
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  const isBalanced =
    data && Math.abs(data.assets.total - data.totalLiabilitiesAndEquity) < 1;

  return (
    <div>
      <Header title="Neraca (Sederhana)" />
      <div className="p-6">
        <div className="mb-4 rounded-lg bg-yellow-50 px-4 py-3 text-xs text-yellow-700">
          Neraca sederhana: Ekuitas dihitung sebagai selisih Aset − Liabilitas
          (laba ditahan akumulasi), bukan neraca akuntansi formal dengan modal
          disetor terpisah.
        </div>

        <div className="mb-4 flex items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Per Tanggal</label>
            <input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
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
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">Aset</h3>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-2 text-gray-600">Kas & Bank</td>
                    <td className="py-2 text-right text-gray-900">{formatRupiah(data.assets.cash)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-gray-600">Piutang Usaha</td>
                    <td className="py-2 text-right text-gray-900">{formatRupiah(data.assets.accountsReceivable)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-gray-600">Persediaan</td>
                    <td className="py-2 text-right text-gray-900">{formatRupiah(data.assets.inventoryValue)}</td>
                  </tr>
                  <tr className="border-t-2 border-gray-300">
                    <td className="py-3 font-bold text-gray-900">TOTAL ASET</td>
                    <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.assets.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">Liabilitas</h3>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-100">
                    <tr>
                      <td className="py-2 text-gray-600">Hutang Usaha</td>
                      <td className="py-2 text-right text-gray-900">{formatRupiah(data.liabilities.accountsPayable)}</td>
                    </tr>
                    <tr className="border-t-2 border-gray-300">
                      <td className="py-3 font-bold text-gray-900">TOTAL LIABILITAS</td>
                      <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.liabilities.total)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">Ekuitas</h3>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-100">
                    <tr>
                      <td className="py-2 text-gray-600">Laba Ditahan (akumulasi)</td>
                      <td className="py-2 text-right text-gray-900">{formatRupiah(data.equity.retainedEarnings)}</td>
                    </tr>
                    <tr className="border-t-2 border-gray-300">
                      <td className="py-3 font-bold text-gray-900">TOTAL EKUITAS</td>
                      <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.equity.total)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className={`rounded-xl px-4 py-3 text-sm ${isBalanced ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                {isBalanced ? '✓ Aset = Liabilitas + Ekuitas (seimbang)' : '⚠ Tidak seimbang — periksa data'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
