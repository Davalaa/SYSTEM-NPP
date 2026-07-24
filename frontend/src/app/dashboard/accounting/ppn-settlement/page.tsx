'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';

interface PpnPreview {
  month: number;
  year: number;
  ppnMasukanInPeriod: number;
  ppnKeluaranInPeriod: number;
  pajakDimukaCarriedForward: number;
  usedFromMasukan: number;
  usedFromDimuka: number;
  kurangBayar: number;
  lebihBayar: number;
}

interface CoaAccount {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  isPostable: boolean;
}

interface JournalLineRow {
  id: string;
  amount: string;
  description: string | null;
  debitAccount: { code: string; name: string };
  creditAccount: { code: string; name: string };
}

interface PpnHistoryEntry {
  id: string;
  date: string;
  description: string;
  createdBy: { id: string; name: string } | null;
  lines: JournalLineRow[];
}

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

export default function PpnSettlementPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [preview, setPreview] = useState<PpnPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [bankAccounts, setBankAccounts] = useState<CoaAccount[]>([]);
  const [bankAccountId, setBankAccountId] = useState('');
  const [buktiSetorNo, setBuktiSetorNo] = useState('');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const [history, setHistory] = useState<PpnHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get('/accounting/ppn-settlement/history');
      setHistory(res.data);
    } catch {
      // biarkan history kosong kalau gagal, bukan blocker utama halaman
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const handlePreview = async () => {
    setLoading(true);
    setError('');
    setSuccessMsg('');
    setPreview(null);
    try {
      const res = await api.get('/accounting/ppn-settlement/preview', {
        params: { month, year },
      });
      setPreview(res.data);

      if (bankAccounts.length === 0) {
        const coaRes = await api.get('/accounting/coa');
        const banks = coaRes.data.filter(
          (a: CoaAccount) =>
            a.isActive && a.isPostable && (a.code.startsWith('121') || a.code.startsWith('122')),
        );
        setBankAccounts(banks);
        if (banks.length > 0) setBankAccountId(banks[0].id);
      }
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal menghitung PPN');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    if (preview.kurangBayar > 0 && !bankAccountId) {
      setError('Rekening bank wajib dipilih untuk PPN kurang bayar');
      return;
    }

    setConfirming(true);
    setError('');
    try {
      await api.post('/accounting/ppn-settlement/confirm', {
        month,
        year,
        bankAccountId: bankAccountId || undefined,
        buktiSetorNo: buktiSetorNo || undefined,
        note: note || undefined,
      });
      setSuccessMsg(
        `PPN periode ${MONTHS[month - 1]} ${year} berhasil ${
          preview.kurangBayar > 0 ? 'disetor' : 'dikompensasikan'
        } & dijurnal.`,
      );
      setPreview(null);
      setBuktiSetorNo('');
      setNote('');
      fetchHistory();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal memproses PPN');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Penyetoran / Kompensasi PPN</h1>
        <p className="mt-1 text-sm text-gray-500">
          Netting PPN Masukan vs PPN Keluaran per periode (SPT Masa PPN). Kelebihan PPN Masukan
          dibawa ke Pajak Dibayar Dimuka untuk periode berikutnya; kekurangan harus disetor kas.
        </p>
      </div>

      <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Bulan</label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Tahun</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-28 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            onClick={handlePreview}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Menghitung...' : 'Hitung PPN'}
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}
        {successMsg && (
          <div className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{successMsg}</div>
        )}

        {preview && (
          <div className="mt-5 space-y-4">
            <div className="rounded-lg bg-gray-50 p-4 text-sm">
              <div className="flex justify-between py-1">
                <span className="text-gray-600">PPN Masukan periode ini</span>
                <span className="font-medium text-gray-900">{fmt(preview.ppnMasukanInPeriod)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-600">PPN Keluaran periode ini</span>
                <span className="font-medium text-gray-900">{fmt(preview.ppnKeluaranInPeriod)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-600">Bawaan Pajak Dibayar Dimuka (periode lalu)</span>
                <span className="font-medium text-gray-900">{fmt(preview.pajakDimukaCarriedForward)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-semibold">
                {preview.kurangBayar > 0 ? (
                  <>
                    <span className="text-red-700">Kurang Bayar (setor kas)</span>
                    <span className="text-red-700">{fmt(preview.kurangBayar)}</span>
                  </>
                ) : (
                  <>
                    <span className="text-green-700">Lebih Bayar (ke Pajak Dibayar Dimuka)</span>
                    <span className="text-green-700">{fmt(preview.lebihBayar)}</span>
                  </>
                )}
              </div>
            </div>

            {preview.kurangBayar > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  Setor Dari Rekening
                </label>
                <select
                  value={bankAccountId}
                  onChange={(e) => setBankAccountId(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Pilih rekening...</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>{b.code} - {b.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                Nomor Bukti Setor Pajak (SSP)
              </label>
              <input
                type="text"
                value={buktiSetorNo}
                onChange={(e) => setBuktiSetorNo(e.target.value)}
                placeholder="Opsional, bisa diisi belakangan"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Catatan</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleConfirm}
                disabled={confirming}
                className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
              >
                {confirming ? 'Memproses...' : 'Proses & Jurnal'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Riwayat Penyetoran/Kompensasi PPN */}
      <div className="mt-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-gray-900">Riwayat Penyetoran PPN</h2>
        <p className="mb-4 text-xs text-gray-500">
          Semua periode yang sudah diproses, biar tidak dobel dan mudah dicek ulang.
        </p>

        {historyLoading ? (
          <div className="py-8 text-center text-sm text-gray-400">Memuat riwayat...</div>
        ) : history.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">
            Belum ada penyetoran/kompensasi PPN yang diproses.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {history.map((h) => {
              const isExpanded = expandedHistoryId === h.id;
              const kurangBayarLine = h.lines.find((l) => l.creditAccount.code.startsWith('12'));
              const lebihBayarLine = h.lines.find((l) => l.debitAccount.code === '16040000');

              return (
                <div key={h.id} className="py-3">
                  <button
                    onClick={() => setExpandedHistoryId(isExpanded ? null : h.id)}
                    className="flex w-full items-center justify-between gap-3 text-left"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900">{h.description}</p>
                      <p className="mt-0.5 text-xs text-gray-400">
                        {new Date(h.date).toLocaleDateString('id-ID', {
                          day: '2-digit', month: 'long', year: 'numeric',
                        })}
                        {h.createdBy ? ` — oleh ${h.createdBy.name}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {kurangBayarLine && (
                        <p className="text-sm font-semibold text-red-600">
                          Setor {fmt(Number(kurangBayarLine.amount))}
                        </p>
                      )}
                      {lebihBayarLine && (
                        <p className="text-sm font-semibold text-green-600">
                          Kompensasi {fmt(Number(lebihBayarLine.amount))}
                        </p>
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-3 space-y-1 rounded-lg bg-gray-50 p-3">
                      {h.lines.map((l) => (
                        <div key={l.id} className="flex items-center justify-between text-xs">
                          <span className="text-gray-600">
                            Dr {l.debitAccount.code} {l.debitAccount.name} / Cr {l.creditAccount.code} {l.creditAccount.name}
                          </span>
                          <span className="font-mono font-medium text-gray-900">{fmt(Number(l.amount))}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
