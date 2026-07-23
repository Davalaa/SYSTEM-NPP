'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api, { downloadExcel, downloadPdf } from '@/lib/api';

interface FinancialNotesResponse {
  asOfDate: string;
  period: { from: string; to: string };
  note1KasSetaraKas: {
    kas: { code: string; name: string; balance: number }[];
    bank: { code: string; name: string; balance: number }[];
    total: number;
  };
  note2PiutangUsaha: number;
  note3Persediaan: number;
  note4PajakDibayarDimuka: { pajakDimukaPPN: number; total: number };
  note5AktivaTetap: {
    hargaPerolehan: { kendaraan: number; peralatanKantor: number; perabotKantor: number; total: number };
    akumulasiPenyusutan: { kendaraan: number; peralatanKantor: number; perabotKantor: number; total: number };
    nilaiBuku: number;
  };
  note6HutangUsaha: number;
  note7PajakYMHDibayar: {
    ppn: number; pph21: number; pph23: number; pph4a2: number; pph25: number; pph29: number; pbb: number; total: number;
  };
  note8BebanYMHDibayar: { biayaKonsultan: number; komisiPenjualan: number; biayaOperasionalLainnya: number; total: number };
  note9HutangLain: { uangMukaPenjualan: number; utangLeasing: number; utangPemegangSaham: number; utangLainnya: number; total: number };
  note10Ekuitas: {
    modal: { edyJokoRiyanta: number; zulmiNatriaHelfi: number; winarti: number; total: number };
    labaDitahanTahunLalu: number;
    labaTahunBerjalan: number;
    total: number;
  };
  note11Penjualan: number;
  note12HargaPokokPenjualan: number;
  note13BebanPenjualan: number;
  note14BebanAdminUmum: number;
  note15PendapatanLain: number;
  note16BebanLain: number;
}

function formatRupiah(value: number) {
  return Number(value || 0).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function FinancialNotesPage() {
  const [data, setData] = useState<FinancialNotesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
  const [from, setFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const fetchData = () => {
    setLoading(true);
    api
      .get('/reports/financial-notes', { params: { asOfDate: asOfDate || undefined, from: from || undefined } })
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
      if (asOfDate) params.set('asOfDate', asOfDate);
      if (from) params.set('from', from);
      const qs = params.toString() ? `?${params.toString()}` : '';
      if (type === 'pdf') {
        await downloadPdf(`/reports/financial-notes/pdf${qs}`, 'catatan-laporan-keuangan.pdf');
      } else {
        await downloadExcel(`/reports/financial-notes/excel${qs}`, 'catatan-laporan-keuangan.xlsx');
      }
    } catch {
      alert('Gagal mengunduh laporan');
    } finally {
      setExporting(null);
    }
  };

  const NoteHeader = ({ no, label }: { no: string; label: string }) => (
    <tr>
      <td colSpan={2} className="pt-5 pb-1.5">
        <div className="flex items-baseline gap-2">
          <span className="flex h-5 min-w-5 items-center justify-center rounded bg-blue-600 px-1 text-[11px] font-bold text-white">
            {no}
          </span>
          <span className="text-sm font-bold text-gray-900">{label}</span>
        </div>
      </td>
    </tr>
  );

  const SubLabel = ({ label }: { label: string }) => (
    <tr>
      <td colSpan={2} className="pl-7 pt-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
        {label}
      </td>
    </tr>
  );

  const Row = ({ label, value, indent = 1 }: { label: string; value: number; indent?: number }) => (
    <tr>
      <td className={`py-1 text-gray-600 ${indent === 1 ? 'pl-7' : 'pl-12'}`}>{label}</td>
      <td className="py-1 text-right text-gray-900">{formatRupiah(value)}</td>
    </tr>
  );

  const TotalRow = ({ label, value, indent = 1 }: { label: string; value: number; indent?: number }) => (
    <tr className="border-t border-gray-200">
      <td className={`py-1.5 font-semibold text-gray-900 ${indent === 1 ? 'pl-7' : 'pl-12'}`}>{label}</td>
      <td className="py-1.5 text-right font-semibold text-gray-900">{formatRupiah(value)}</td>
    </tr>
  );

  return (
    <div>
      <Header title="Catatan Laporan Keuangan" />
      <div className="p-6">
        <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-xs text-blue-700">
          16 catatan sesuai sheet &quot;Catatan Laporan Keuangan&quot; di Excel finance — merinci
          sub-akun di balik tiap angka besar di Neraca (Catatan 1-10) dan Laba Rugi (Catatan
          11-16).
        </div>

        <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Per Tanggal (Neraca)</label>
            <input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Awal Periode (Laba Rugi)</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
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
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-gray-50">
                <NoteHeader no="1" label="Kas & Setara Kas" />
                <SubLabel label="Kas" />
                {data.note1KasSetaraKas.kas.map((a) => (
                  <Row key={a.code} label={a.name} value={a.balance} indent={2} />
                ))}
                <SubLabel label="Bank" />
                {data.note1KasSetaraKas.bank.map((a) => (
                  <Row key={a.code} label={a.name} value={a.balance} indent={2} />
                ))}
                <TotalRow label="Total Kas & Setara Kas" value={data.note1KasSetaraKas.total} />

                <NoteHeader no="2" label="Piutang Usaha" />
                <TotalRow label="Piutang Usaha" value={data.note2PiutangUsaha} />

                <NoteHeader no="3" label="Persediaan Barang Dagang" />
                <TotalRow label="Persediaan Barang Dagang" value={data.note3Persediaan} />

                <NoteHeader no="4" label="Pajak Dibayar Dimuka" />
                <Row label="Pajak Dimuka PPN" value={data.note4PajakDibayarDimuka.pajakDimukaPPN} />

                <NoteHeader no="5" label="Aktiva Tetap (Net)" />
                <SubLabel label="Harga Perolehan" />
                <Row label="Kendaraan" value={data.note5AktivaTetap.hargaPerolehan.kendaraan} indent={2} />
                <Row label="Peralatan Kantor" value={data.note5AktivaTetap.hargaPerolehan.peralatanKantor} indent={2} />
                <Row label="Perabot Kantor" value={data.note5AktivaTetap.hargaPerolehan.perabotKantor} indent={2} />
                <TotalRow label="Total Harga Perolehan" value={data.note5AktivaTetap.hargaPerolehan.total} />
                <SubLabel label="Akumulasi Penyusutan" />
                <Row label="Kendaraan" value={data.note5AktivaTetap.akumulasiPenyusutan.kendaraan} indent={2} />
                <Row label="Peralatan Kantor" value={data.note5AktivaTetap.akumulasiPenyusutan.peralatanKantor} indent={2} />
                <Row label="Perabot Kantor" value={data.note5AktivaTetap.akumulasiPenyusutan.perabotKantor} indent={2} />
                <TotalRow label="Total Penyusutan" value={data.note5AktivaTetap.akumulasiPenyusutan.total} />
                <TotalRow label="Nilai Buku" value={data.note5AktivaTetap.nilaiBuku} />

                <NoteHeader no="6" label="Hutang Usaha" />
                <TotalRow label="Hutang Usaha" value={data.note6HutangUsaha} />

                <NoteHeader no="7" label="Pajak Yang Masih Harus Dibayar" />
                <Row label="PPN" value={data.note7PajakYMHDibayar.ppn} />
                <Row label="PPh Pasal 21" value={data.note7PajakYMHDibayar.pph21} />
                <Row label="PPh Pasal 23" value={data.note7PajakYMHDibayar.pph23} />
                <Row label="PPh Pasal 4(2)" value={data.note7PajakYMHDibayar.pph4a2} />
                <Row label="PPh Pasal 25" value={data.note7PajakYMHDibayar.pph25} />
                <Row label="PPh Pasal 29" value={data.note7PajakYMHDibayar.pph29} />
                <Row label="PBB" value={data.note7PajakYMHDibayar.pbb} />
                <TotalRow label="Total Hutang Pajak" value={data.note7PajakYMHDibayar.total} />

                <NoteHeader no="8" label="Beban Masih Harus Dibayar" />
                <Row label="Biaya Konsultan" value={data.note8BebanYMHDibayar.biayaKonsultan} />
                <Row label="Komisi Penjualan" value={data.note8BebanYMHDibayar.komisiPenjualan} />
                <Row label="Biaya Operasional Lainnya" value={data.note8BebanYMHDibayar.biayaOperasionalLainnya} />
                <TotalRow label="Total Beban Masih Harus Dibayar" value={data.note8BebanYMHDibayar.total} />

                <NoteHeader no="9" label="Hutang Lain" />
                <Row label="Uang Muka Penjualan" value={data.note9HutangLain.uangMukaPenjualan} />
                <Row label="Utang Leasing" value={data.note9HutangLain.utangLeasing} />
                <Row label="Utang Pemegang Saham" value={data.note9HutangLain.utangPemegangSaham} />
                <Row label="Utang Lainnya" value={data.note9HutangLain.utangLainnya} />
                <TotalRow label="Total Hutang Lain" value={data.note9HutangLain.total} />

                <NoteHeader no="10" label="Ekuitas" />
                <SubLabel label="Modal" />
                <Row label="Tn. Edy Joko Riyanta" value={data.note10Ekuitas.modal.edyJokoRiyanta} indent={2} />
                <Row label="Ny. Zulmi Natria Helfi" value={data.note10Ekuitas.modal.zulmiNatriaHelfi} indent={2} />
                <Row label="Ny. Winarti" value={data.note10Ekuitas.modal.winarti} indent={2} />
                <TotalRow label="Total Modal" value={data.note10Ekuitas.modal.total} />
                <Row label="Laba Ditahan Tahun Lalu" value={data.note10Ekuitas.labaDitahanTahunLalu} />
                <Row label="Laba (Rugi) Tahun Berjalan" value={data.note10Ekuitas.labaTahunBerjalan} />
                <TotalRow label="Total Ekuitas" value={data.note10Ekuitas.total} />

                <NoteHeader no="11" label="Penjualan" />
                <TotalRow label="Penjualan" value={data.note11Penjualan} />

                <NoteHeader no="12" label="Harga Pokok Penjualan" />
                <TotalRow label="Harga Pokok Penjualan" value={data.note12HargaPokokPenjualan} />

                <NoteHeader no="13" label="Beban Penjualan" />
                <TotalRow label="Beban Penjualan" value={data.note13BebanPenjualan} />

                <NoteHeader no="14" label="Beban Administrasi & Umum" />
                <TotalRow label="Beban Administrasi & Umum" value={data.note14BebanAdminUmum} />

                <NoteHeader no="15" label="Pendapatan Lain" />
                <TotalRow label="Pendapatan Lain" value={data.note15PendapatanLain} />

                <NoteHeader no="16" label="Beban Lain" />
                <TotalRow label="Beban Lain" value={data.note16BebanLain} />
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
