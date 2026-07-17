'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api, { downloadExcel, downloadPdf } from '@/lib/api';

interface EquityRow {
  label: string;
  modal: number;
  labaDitahan: number;
  total: number;
}

interface ShareholderRow {
  code: string;
  name: string;
  saldoAwal: number;
  setoran: number;
  saldoAkhir: number;
}

interface EquityStatementResponse {
  range: { from: string; to: string };
  tabel: {
    saldoAwal: EquityRow;
    setoranModal: EquityRow;
    labaTahunBerjalan: EquityRow;
    saldoAkhir: EquityRow;
  };
  perShareholder: ShareholderRow[];
}

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

function firstDayOfYear() {
  return `${new Date().getFullYear()}-01-01`;
}

export default function EquityStatementPage() {
  const [data, setData] = useState<EquityStatementResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState(firstDayOfYear());
  const [to, setTo] = useState(new Date().toISOString().split('T')[0]);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const fetchData = () => {
    setLoading(true);
    api
      .get('/reports/equity-statement', { params: { from: from || undefined, to: to || undefined } })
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
      const qs = `?from=${from}&to=${to}`;
      if (type === 'pdf') {
        await downloadPdf(`/reports/equity-statement/pdf${qs}`, 'laporan-perubahan-ekuitas.pdf');
      } else {
        await downloadExcel(`/reports/equity-statement/excel${qs}`, 'laporan-perubahan-ekuitas.xlsx');
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div>
      <Header title="Laporan Perubahan Ekuitas" />
      <div className="p-6">
        <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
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
          <div className="space-y-4">
            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                Ringkasan Perubahan Ekuitas
              </h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs font-medium text-gray-500">
                    <th className="py-2">Keterangan</th>
                    <th className="py-2 text-right">Modal Saham</th>
                    <th className="py-2 text-right">Saldo Laba Ditahan</th>
                    <th className="py-2 text-right">Jumlah Ekuitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {[data.tabel.saldoAwal, data.tabel.setoranModal, data.tabel.labaTahunBerjalan].map((row) => (
                    <tr key={row.label}>
                      <td className="py-2 text-gray-600">{row.label}</td>
                      <td className="py-2 text-right text-gray-900">{formatRupiah(row.modal)}</td>
                      <td className="py-2 text-right text-gray-900">{formatRupiah(row.labaDitahan)}</td>
                      <td className="py-2 text-right text-gray-900">{formatRupiah(row.total)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-gray-300">
                    <td className="py-3 font-bold text-gray-900">{data.tabel.saldoAkhir.label}</td>
                    <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.tabel.saldoAkhir.modal)}</td>
                    <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.tabel.saldoAkhir.labaDitahan)}</td>
                    <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.tabel.saldoAkhir.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                Rincian Setoran Modal per Pemegang Saham
              </h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs font-medium text-gray-500">
                    <th className="py-2">Pemegang Saham</th>
                    <th className="py-2 text-right">Saldo Awal</th>
                    <th className="py-2 text-right">Setoran</th>
                    <th className="py-2 text-right">Saldo Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.perShareholder.map((s) => (
                    <tr key={s.code}>
                      <td className="py-2 text-gray-800">{s.name}</td>
                      <td className="py-2 text-right text-gray-900">{formatRupiah(s.saldoAwal)}</td>
                      <td className="py-2 text-right text-gray-900">{formatRupiah(s.setoran)}</td>
                      <td className="py-2 text-right text-gray-900">{formatRupiah(s.saldoAkhir)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
