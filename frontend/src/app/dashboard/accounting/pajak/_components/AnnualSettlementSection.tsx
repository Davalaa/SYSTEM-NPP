'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import CurrencyInput from '@/components/CurrencyInput';

interface SettlementPreview {
  year: number;
  pajakKini: number;
  creditPph22: number;
  creditPph23: number;
  creditPph25: number;
  usedPph22: number;
  usedPph23: number;
  usedPph25: number;
  totalUsed: number;
  kurangBayar: number;
  sisaKreditTidakTerpakai: number;
}

interface JournalLineRow {
  id: string;
  amount: string;
  description: string | null;
  debitAccount: { code: string; name: string };
  creditAccount: { code: string; name: string };
}

interface SettlementHistoryEntry {
  id: string;
  date: string;
  description: string;
  createdBy: { id: string; name: string } | null;
  lines: JournalLineRow[];
}

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

export default function AnnualSettlementSection({ onSettled }: { onSettled?: () => void }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [pajakKini, setPajakKini] = useState('');
  const [preview, setPreview] = useState<SettlementPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const [history, setHistory] = useState<SettlementHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get('/accounting/pph-badan-settlement/history');
      setHistory(res.data);
    } catch {
      // biarkan kosong, bukan blocker utama
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const handlePreview = async () => {
    setError('');
    setSuccessMsg('');
    setPreview(null);
    const pajakKiniNumber = Number(pajakKini);
    if (!pajakKiniNumber || pajakKiniNumber <= 0) {
      setError('Pajak Kini harus lebih besar dari 0');
      return;
    }

    setLoading(true);
    try {
      const res = await api.get('/accounting/pph-badan-settlement/preview', {
        params: { year, pajakKini: pajakKiniNumber },
      });
      setPreview(res.data);
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal menghitung settlement');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setConfirming(true);
    setError('');
    try {
      await api.post('/accounting/pph-badan-settlement/confirm', {
        year: preview.year,
        pajakKini: preview.pajakKini,
        note: note || undefined,
      });
      setSuccessMsg(`Settlement PPh Badan tahun ${preview.year} berhasil diproses & dijurnal.`);
      setPreview(null);
      setPajakKini('');
      setNote('');
      fetchHistory();
      onSettled?.();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal memproses settlement');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="mt-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="mb-1 font-semibold text-gray-900">Settlement Tahunan PPh Badan</h2>
      <p className="mb-4 text-xs text-gray-500">
        Input Pajak Kini hasil hitungan finance (SPT Tahunan). Sistem otomatis mengurangi
        Pajak Kini dengan kredit Pajak Dimuka PPh 22, 23, dan 25 sampai nol — sisanya (kalau
        masih ada) jadi PPh 29 kurang bayar di Utang Pajak Pasal 29, siap dilunasi lewat
        tombol &quot;Bayar&quot; di atas.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">Tahun</label>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-28 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">Pajak Kini (Rp)</label>
          <CurrencyInput
            value={pajakKini}
            onChange={setPajakKini}
            placeholder="0"
            className="w-48 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <button
          onClick={handlePreview}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Menghitung...' : 'Hitung'}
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
              <span className="text-gray-600">Pajak Kini</span>
              <span className="font-medium text-gray-900">{fmt(preview.pajakKini)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-gray-600">Dipakai dari Pajak Dimuka PPh 22</span>
              <span className="font-medium text-gray-900">
                {fmt(preview.usedPph22)} <span className="text-gray-400">/ {fmt(preview.creditPph22)}</span>
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-gray-600">Dipakai dari Pajak Dimuka PPh 23</span>
              <span className="font-medium text-gray-900">
                {fmt(preview.usedPph23)} <span className="text-gray-400">/ {fmt(preview.creditPph23)}</span>
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-gray-600">Dipakai dari Pajak Dimuka PPh 25</span>
              <span className="font-medium text-gray-900">
                {fmt(preview.usedPph25)} <span className="text-gray-400">/ {fmt(preview.creditPph25)}</span>
              </span>
            </div>
            {preview.sisaKreditTidakTerpakai > 0.01 && (
              <div className="flex justify-between py-1">
                <span className="text-gray-600">Sisa kredit tidak terpakai (tetap di Pajak Dimuka)</span>
                <span className="font-medium text-gray-900">{fmt(preview.sisaKreditTidakTerpakai)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-semibold">
              {preview.kurangBayar > 0.01 ? (
                <>
                  <span className="text-red-700">PPh 29 Kurang Bayar</span>
                  <span className="text-red-700">{fmt(preview.kurangBayar)}</span>
                </>
              ) : (
                <>
                  <span className="text-green-700">Lunas dari kredit pajak dimuka</span>
                  <span className="text-green-700">Rp 0</span>
                </>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Catatan</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Opsional"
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

      {/* Riwayat */}
      <div className="mt-6 border-t border-gray-100 pt-4">
        <h3 className="mb-1 text-sm font-semibold text-gray-900">Riwayat Settlement</h3>
        {historyLoading ? (
          <div className="py-6 text-center text-sm text-gray-400">Memuat riwayat...</div>
        ) : history.length === 0 ? (
          <div className="py-6 text-center text-sm text-gray-400">
            Belum ada settlement tahunan yang diproses.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {history.map((h) => {
              const isExpanded = expandedId === h.id;
              return (
                <div key={h.id} className="py-3">
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : h.id)}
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
