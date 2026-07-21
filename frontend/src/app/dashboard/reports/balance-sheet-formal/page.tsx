'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api, { downloadExcel, downloadPdf } from '@/lib/api';

interface BalanceSheetFormalResponse {
  asOfDate: string;
  aktiva: {
    aktivaLancar: {
      kasSetaraKas: number;
      investasi: number;
      piutangUsaha: number;
      piutangPegawai: number;
      piutangLainLain: number;
      piutang: number;
      uangMuka: number;
      persediaan: number;
      biayaDibayarDimuka: number;
      pajakDibayarDimuka: number;
      total: number;
    };
    aktivaTetap: {
      tanah: number;
      gedung: number;
      kendaraan: number;
      peralatanKantor: number;
      perabotKantor: number;
      akumulasiPenyusutan: number;
      hargaPerolehan: number;
      total: number;
    };
    totalAktiva: number;
  };
  kewajibanDanEkuitas: {
    kewajibanLancar: {
      utangSupplier: number;
      uangMukaPelanggan: number;
      utangPajak: number;
      biayaYMHDibayar: number;
      utangLainLain: number;
      total: number;
    };
    ekuitas: {
      modal: number;
      saldoLaba: number;
      labaTahunBerjalan: number;
      saldoAwalMigrasi: number;
      total: number;
    };
    totalKewajibanDanEkuitas: number;
  };
  selisih: number;
}

function formatRupiah(value: number) {
  return Number(value || 0).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function BalanceSheetFormalPage() {
  const [data, setData] = useState<BalanceSheetFormalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const fetchData = () => {
    setLoading(true);
    api
      .get('/reports/balance-sheet-formal', { params: { asOfDate: asOfDate || undefined } })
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
        await downloadPdf(`/reports/balance-sheet-formal/pdf${qs}`, 'neraca-resmi.pdf');
      } else {
        await downloadExcel(`/reports/balance-sheet-formal/excel${qs}`, 'neraca-resmi.xlsx');
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  const isBalanced = data && Math.abs(data.selisih) < 1;

  const Row = ({ label, value, indent = false }: { label: string; value: number; indent?: boolean }) => (
    <tr>
      <td className={`py-1.5 text-gray-600 ${indent ? 'pl-5' : ''}`}>{label}</td>
      <td className="py-1.5 text-right text-gray-900">{formatRupiah(value)}</td>
    </tr>
  );

  const TotalRow = ({ label, value }: { label: string; value: number }) => (
    <tr className="border-t border-gray-300">
      <td className="py-2 font-semibold text-gray-900">{label}</td>
      <td className="py-2 text-right font-semibold text-gray-900">{formatRupiah(value)}</td>
    </tr>
  );

  const SectionHeader = ({ label }: { label: string }) => (
    <tr>
      <td colSpan={2} className="pt-3 pb-1 text-xs font-bold uppercase tracking-wide text-gray-500">
        {label}
      </td>
    </tr>
  );

  return (
    <div>
      <Header title="Neraca Resmi" />
      <div className="p-6">
        <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-xs text-blue-700">
          Format sesuai sheet Neraca di Excel finance — Aktiva Lancar & Aktiva Tetap dipecah
          per jenis, bukan versi ringkas.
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
              <h3 className="mb-1 text-sm font-bold uppercase tracking-wide text-gray-800">Aktiva</h3>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-gray-50">
                  <SectionHeader label="Aktiva Lancar" />
                  <Row label="Kas & Setara Kas" value={data.aktiva.aktivaLancar.kasSetaraKas} indent />
                  <Row label="Investasi" value={data.aktiva.aktivaLancar.investasi} indent />
                  <Row label="Piutang Usaha" value={data.aktiva.aktivaLancar.piutangUsaha} indent />
                  <Row label="Piutang Pegawai" value={data.aktiva.aktivaLancar.piutangPegawai} indent />
                  <Row label="Piutang Lain-lain" value={data.aktiva.aktivaLancar.piutangLainLain} indent />
                  <Row label="Uang Muka" value={data.aktiva.aktivaLancar.uangMuka} indent />
                  <Row label="Persediaan" value={data.aktiva.aktivaLancar.persediaan} indent />
                  <Row label="Biaya Dibayar Dimuka" value={data.aktiva.aktivaLancar.biayaDibayarDimuka} indent />
                  <Row label="Pajak Dibayar Dimuka" value={data.aktiva.aktivaLancar.pajakDibayarDimuka} indent />
                  <TotalRow label="Total Aktiva Lancar" value={data.aktiva.aktivaLancar.total} />

                  <SectionHeader label="Aktiva Tetap" />
                  <Row label="Tanah" value={data.aktiva.aktivaTetap.tanah} indent />
                  <Row label="Gedung" value={data.aktiva.aktivaTetap.gedung} indent />
                  <Row label="Kendaraan" value={data.aktiva.aktivaTetap.kendaraan} indent />
                  <Row label="Peralatan Kantor" value={data.aktiva.aktivaTetap.peralatanKantor} indent />
                  <Row label="Perabot Kantor" value={data.aktiva.aktivaTetap.perabotKantor} indent />
                  <Row label="Akumulasi Penyusutan" value={data.aktiva.aktivaTetap.akumulasiPenyusutan} indent />
                  <TotalRow label="Total Aktiva Tetap (Net)" value={data.aktiva.aktivaTetap.total} />

                  <tr className="border-t-2 border-gray-400">
                    <td className="pt-3 text-base font-bold text-gray-900">TOTAL AKTIVA</td>
                    <td className="pt-3 text-right text-base font-bold text-gray-900">
                      {formatRupiah(data.aktiva.totalAktiva)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="mb-1 text-sm font-bold uppercase tracking-wide text-gray-800">
                  Kewajiban &amp; Ekuitas
                </h3>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-gray-50">
                    <SectionHeader label="Kewajiban Lancar" />
                    <Row label="Utang Usaha" value={data.kewajibanDanEkuitas.kewajibanLancar.utangSupplier} indent />
                    <Row
                      label="Pajak Yang Masih Harus Dibayar"
                      value={data.kewajibanDanEkuitas.kewajibanLancar.utangPajak}
                      indent
                    />
                    <Row
                      label="Beban Yang Masih Harus Dibayar"
                      value={data.kewajibanDanEkuitas.kewajibanLancar.biayaYMHDibayar}
                      indent
                    />
                    <Row label="Utang Lain" value={data.kewajibanDanEkuitas.kewajibanLancar.utangLainLain} indent />
                    <TotalRow
                      label="Total Kewajiban Lancar"
                      value={data.kewajibanDanEkuitas.kewajibanLancar.total}
                    />

                    <SectionHeader label="Kewajiban Jk Panjang" />
                    <Row label="(belum ada akun terpisah)" value={0} indent />

                    <SectionHeader label="Ekuitas" />
                    <Row label="Modal" value={data.kewajibanDanEkuitas.ekuitas.modal} indent />
                    <Row label="Laba (Rugi) Ditahan" value={data.kewajibanDanEkuitas.ekuitas.saldoLaba} indent />
                    <Row
                      label="Laba (Rugi) Tahun Berjalan"
                      value={data.kewajibanDanEkuitas.ekuitas.labaTahunBerjalan}
                      indent
                    />
                    <Row
                      label="Saldo Awal Migrasi (Piutang/Hutang)"
                      value={data.kewajibanDanEkuitas.ekuitas.saldoAwalMigrasi}
                      indent
                    />
                    <TotalRow label="Total Ekuitas" value={data.kewajibanDanEkuitas.ekuitas.total} />

                    <tr className="border-t-2 border-gray-400">
                      <td className="pt-3 text-base font-bold text-gray-900">TOTAL KEWAJIBAN &amp; EKUITAS</td>
                      <td className="pt-3 text-right text-base font-bold text-gray-900">
                        {formatRupiah(data.kewajibanDanEkuitas.totalKewajibanDanEkuitas)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div
                className={`rounded-xl px-4 py-3 text-sm ${
                  isBalanced ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                }`}
              >
                {isBalanced
                  ? '✓ Aktiva = Kewajiban + Ekuitas (seimbang)'
                  : `⚠ Tidak seimbang — selisih ${formatRupiah(data.selisih)}`}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
