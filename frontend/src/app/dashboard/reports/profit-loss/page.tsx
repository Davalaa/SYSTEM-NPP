'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api, { downloadExcel, downloadPdf } from '@/lib/api';

interface ProfitLossResponse {
  range: { from: string | null; to: string | null };
  pendapatan: { penjualanBersih: number };
  hpp: number;
  labaKotor: number;
  marginKotorPercent: number;
  bebanUsaha: {
    bebanPenjualan: number;
    bebanUmumAdmin: { payroll: number; total: number };
    total: number;
  };
  labaUsaha: number;
  pendapatanBebanLain: {
    pendapatanLain: { byAccount: Record<string, number>; total: number };
    bebanLain: { byAccount: Record<string, number>; total: number };
    net: number;
  };
  labaSebelumPajak: number;
  pajakPenghasilan: { pajakKini: number; total: number };
  labaSetelahPajak: number;
  netMarginPercent: number;
}

function formatRupiah(value: number) {
  return Number(value || 0).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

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

  const Row = ({ label, value, indent = false }: { label: string; value: number; indent?: boolean }) => (
    <tr>
      <td className={`py-1.5 text-gray-600 ${indent ? 'pl-5' : ''}`}>{label}</td>
      <td className={`py-1.5 text-right ${value < 0 ? 'text-red-600' : 'text-gray-900'}`}>
        {formatRupiah(value)}
      </td>
    </tr>
  );

  const TotalRow = ({ label, value }: { label: string; value: number }) => (
    <tr className="border-t border-gray-300">
      <td className="py-2 font-semibold text-gray-900">{label}</td>
      <td className={`py-2 text-right font-semibold ${value < 0 ? 'text-red-600' : 'text-gray-900'}`}>
        {formatRupiah(value)}
      </td>
    </tr>
  );

  const SectionHeader = ({ roman, label }: { roman: string; label: string }) => (
    <tr>
      <td colSpan={2} className="pt-4 pb-1 text-xs font-bold uppercase tracking-wide text-gray-500">
        {roman}. {label}
      </td>
    </tr>
  );

  return (
    <div>
      <Header title="Laba Rugi & Margin" />
      <div className="p-6">
        <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-xs text-blue-700">
          Format sesuai sheet Laporan Laba Rugi di Excel finance — dikelompokkan per bagian
          (Pendapatan, HPP, Beban Usaha, Pendapatan/Beban Lain, Pajak Penghasilan), bukan daftar
          akun mentah.
        </div>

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
                <tbody className="divide-y divide-gray-50">
                  <SectionHeader roman="I" label="Pendapatan" />
                  <Row label="Penjualan Bersih" value={data.pendapatan.penjualanBersih} indent />

                  <SectionHeader roman="II" label="Harga Pokok Penjualan" />
                  <Row label="Harga Pokok Penjualan" value={-data.hpp} indent />
                  <TotalRow label="Laba (Rugi) Kotor" value={data.labaKotor} />

                  <SectionHeader roman="III" label="Beban Usaha" />
                  <Row label="Beban Penjualan" value={-data.bebanUsaha.bebanPenjualan} indent />
                  <Row
                    label="Beban Umum & Administrasi"
                    value={-data.bebanUsaha.bebanUmumAdmin.total}
                    indent
                  />
                  <TotalRow label="Jumlah Beban Usaha" value={-data.bebanUsaha.total} />
                  <TotalRow label="Laba (Rugi) Usaha" value={data.labaUsaha} />

                  <SectionHeader roman="IV" label="Pendapatan (Beban) Lain-lain" />
                  <Row label="Pendapatan Lain" value={data.pendapatanBebanLain.pendapatanLain.total} indent />
                  <Row label="Beban Lain" value={-data.pendapatanBebanLain.bebanLain.total} indent />
                  <TotalRow
                    label="Jumlah Pendapatan (Beban) Lain"
                    value={data.pendapatanBebanLain.net}
                  />
                  <TotalRow label="Laba (Rugi) Sebelum Pajak" value={data.labaSebelumPajak} />

                  <SectionHeader roman="V" label="Pajak Penghasilan" />
                  <Row label="Pajak Kini" value={-data.pajakPenghasilan.pajakKini} indent />
                  <TotalRow label="Jumlah Pajak Penghasilan" value={-data.pajakPenghasilan.total} />

                  <tr className="border-t-2 border-gray-400">
                    <td className="pt-3 text-lg font-bold text-gray-900">LABA (RUGI) SETELAH PAJAK</td>
                    <td
                      className={`pt-3 text-right text-lg font-bold ${
                        data.labaSetelahPajak >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {formatRupiah(data.labaSetelahPajak)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-xs text-gray-500">Margin Kotor</p>
                <p className="mt-1 text-2xl font-bold text-blue-600">
                  {data.marginKotorPercent.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-xs text-gray-500">Margin Bersih (Setelah Pajak)</p>
                <p
                  className={`mt-1 text-2xl font-bold ${
                    data.netMarginPercent >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {data.netMarginPercent.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
