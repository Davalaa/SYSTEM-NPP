'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api, { downloadPdf } from '@/lib/api';

interface CashFlowResponse {
  range: { from: string; to: string };
  aktivitasOperasi: {
    labaSebelumPajak: number;
    penyesuaian: { penyusutan: number };
    arusKasSebelumModalKerja: number;
    perubahanModalKerja: {
      piutangUsaha: number;
      piutangPegawai: number;
      piutangLainLain: number;
      uangMuka: number;
      persediaan: number;
      biayaDibayarDimuka: number;
      pajakDibayarDimuka: number;
      hutangUsaha: number;
      hutangLain: number;
      pajakYMHDibayar: number;
      bebanYMHDibayar: number;
      bebanPajak: number;
      lainnyaOperasi: number;
    };
    kasNetOperasi: number;
  };
  aktivitasInvestasi: {
    pembelianAsetTetap: number;
    penjualanAsetTetap: number;
    kasNetInvestasi: number;
  };
  aktivitasPendanaan: {
    penambahanModal: number;
    pinjaman: number;
    dividen: number;
    kasNetPendanaan: number;
  };
  kenaikankasTotal: number;
  kasAwal: number;
  kasAkhir: number;
  kasAkhirSeharusnya: number;
  selisih: number;
  livenessCheck: { valid: boolean; selisih: number; message: string };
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

export default function CashFlowStatementPage() {
  const [data, setData] = useState<CashFlowResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState(firstDayOfYear());
  const [to, setTo] = useState(new Date().toISOString().split('T')[0]);
  const [exporting, setExporting] = useState<'pdf' | null>(null);

  const fetchData = () => {
    setLoading(true);
    api
      .get('/reports/cash-flow', { params: { from: from || undefined, to: to || undefined } })
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExportPdf = async () => {
    setExporting('pdf');
    try {
      const qs = `?from=${from}&to=${to}`;
      await downloadPdf(`/reports/cash-flow/pdf${qs}`, 'laporan-arus-kas.pdf');
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div>
      <Header title="Laporan Arus Kas" />
      <div className="p-6">
        <div className="mb-4 rounded-lg bg-yellow-50 px-4 py-3 text-xs text-yellow-700">
          Metode tidak langsung: dimulai dari Laba Sebelum Pajak, disesuaikan
          dengan item non-kas dan perubahan modal kerja, dikelompokkan per
          Aktivitas Operasi/Investasi/Pendanaan berdasarkan kategori arus kas
          tiap akun.
        </div>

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
              onClick={handleExportPdf}
              disabled={exporting !== null}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
            >
              {exporting === 'pdf' ? 'Mengunduh...' : '📄 Export PDF'}
            </button>
          </div>
        </div>

        {loading || !data ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <div className="space-y-4">
            <div
              className={`rounded-xl px-4 py-3 text-sm ${
                data.livenessCheck.valid
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {data.livenessCheck.valid ? '✓ ' : '⚠ '}
              {data.livenessCheck.message}
            </div>

            <div className="grid grid-cols-3 gap-4">
              {/* Aktivitas Operasi */}
              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                  I. Aktivitas Operasi
                </h3>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-100">
                    <tr><td className="py-2 text-gray-600">Laba (Rugi) Sebelum Pajak Penghasilan</td><td className="py-2 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.labaSebelumPajak)}</td></tr>
                    <tr><td className="py-2 pl-3 text-xs text-gray-500">Penyusutan Aset Tetap</td><td className="py-2 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.penyesuaian.penyusutan)}</td></tr>
                    <tr className="border-t border-gray-200">
                      <td className="py-2 font-medium text-gray-700">Arus Kas Operasi Sebelum Perubahan Modal Kerja</td>
                      <td className="py-2 text-right font-medium text-gray-900">{formatRupiah(data.aktivitasOperasi.arusKasSebelumModalKerja)}</td>
                    </tr>
                    <tr><td colSpan={2} className="pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Perubahan Modal Kerja</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Piutang Usaha</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.piutangUsaha)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Piutang Pegawai</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.piutangPegawai)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Piutang Lain-lain</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.piutangLainLain)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Uang Muka</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.uangMuka)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Persediaan</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.persediaan)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Biaya Dibayar Dimuka</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.biayaDibayarDimuka)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Pajak Dibayar Dimuka</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.pajakDibayarDimuka)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Hutang Usaha</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.hutangUsaha)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Hutang Lain</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.hutangLain)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Pajak Yang Masih Harus Dibayar</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.pajakYMHDibayar)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Beban Yang Masih Harus Dibayar</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.bebanYMHDibayar)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-gray-600">Beban Pajak</td><td className="py-1.5 text-right text-gray-900">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.bebanPajak)}</td></tr>
                    <tr><td className="py-1.5 pl-3 text-xs text-gray-400">Akun Operasi Lainnya</td><td className="py-1.5 text-right text-gray-500">{formatRupiah(data.aktivitasOperasi.perubahanModalKerja.lainnyaOperasi)}</td></tr>
                    <tr className="border-t-2 border-gray-300">
                      <td className="py-3 font-bold text-gray-900">Kas Bersih Dari Aktivitas Operasi</td>
                      <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.aktivitasOperasi.kasNetOperasi)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Aktivitas Investasi */}
              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                  II. Aktivitas Investasi
                </h3>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-100">
                    <tr><td className="py-2 text-gray-600">Pembelian Aset Tetap</td><td className="py-2 text-right text-gray-900">{formatRupiah(data.aktivitasInvestasi.pembelianAsetTetap)}</td></tr>
                    <tr><td className="py-2 text-gray-600">Penjualan Aset Tetap</td><td className="py-2 text-right text-gray-900">{formatRupiah(data.aktivitasInvestasi.penjualanAsetTetap)}</td></tr>
                    <tr className="border-t-2 border-gray-300">
                      <td className="py-3 font-bold text-gray-900">Kas Bersih Investasi</td>
                      <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.aktivitasInvestasi.kasNetInvestasi)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Aktivitas Pendanaan */}
              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
                  III. Aktivitas Pendanaan
                </h3>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-100">
                    <tr><td className="py-2 text-gray-600">Penambahan Modal</td><td className="py-2 text-right text-gray-900">{formatRupiah(data.aktivitasPendanaan.penambahanModal)}</td></tr>
                    <tr><td className="py-2 text-gray-600">Pinjaman Bank</td><td className="py-2 text-right text-gray-900">{formatRupiah(data.aktivitasPendanaan.pinjaman)}</td></tr>
                    <tr><td className="py-2 text-gray-600">Pembayaran Dividen</td><td className="py-2 text-right text-gray-900">{formatRupiah(data.aktivitasPendanaan.dividen)}</td></tr>
                    <tr className="border-t-2 border-gray-300">
                      <td className="py-3 font-bold text-gray-900">Kas Bersih Pendanaan</td>
                      <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.aktivitasPendanaan.kasNetPendanaan)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-2 font-semibold text-gray-800">Kenaikan (Penurunan) Kas Bersih</td>
                    <td className="py-2 text-right font-semibold text-gray-900">{formatRupiah(data.kenaikankasTotal)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-gray-600">Kas & Setara Kas Awal Periode</td>
                    <td className="py-2 text-right text-gray-900">{formatRupiah(data.kasAwal)}</td>
                  </tr>
                  <tr className="border-t-2 border-gray-300">
                    <td className="py-3 font-bold text-gray-900">Kas & Setara Kas Akhir Periode</td>
                    <td className="py-3 text-right font-bold text-gray-900">{formatRupiah(data.kasAkhir)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
