'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';

type TaxType = 'PPH_21' | 'PPH_23' | 'PPH_4A2' | 'PPH_25' | 'PPH_29' | 'PBB';

const TAX_TYPES: { value: TaxType; label: string }[] = [
  { value: 'PPH_21', label: 'PPh Pasal 21 — karyawan' },
  { value: 'PPH_23', label: 'PPh Pasal 23 — jasa' },
  { value: 'PPH_4A2', label: 'PPh Pasal 4(2) — final' },
  { value: 'PPH_25', label: 'PPh Pasal 25 — angsuran PPh Badan' },
  { value: 'PPH_29', label: 'PPh Pasal 29 — kurang bayar PPh Badan' },
  { value: 'PBB', label: 'PBB' },
];

interface JournalLineRow {
  id: string;
  amount: string;
  description: string | null;
  debitAccount: { code: string; name: string };
  creditAccount: { code: string; name: string };
}

interface TaxLiabilityEntry {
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

export default function TaxLiabilityPage() {
  const [taxType, setTaxType] = useState<TaxType>('PPH_25');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [history, setHistory] = useState<TaxLiabilityEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get('/accounting/tax-liability/history');
      setHistory(res.data);
    } catch {
      // biarkan kosong, bukan blocker utama
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const handleSubmit = async () => {
    setError('');
    setSuccessMsg('');
    const amountNumber = Number(amount);
    if (!amountNumber || amountNumber <= 0) {
      setError('Jumlah kewajiban harus lebih besar dari 0');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/accounting/tax-liability/accrue', {
        taxType,
        amount: amountNumber,
        note: note || undefined,
      });
      setSuccessMsg('Kewajiban pajak berhasil dicatat.');
      setAmount('');
      setNote('');
      fetchHistory();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal mencatat kewajiban pajak');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Catat Kewajiban Pajak</h1>
        <p className="mt-1 text-sm text-gray-500">
          Untuk PPh 4(2), 25, 29, dan PBB — dihitung manual oleh finance (cek Coretax dulu)
          sebelum dibayar. Catat di sini dulu (saldo Utang Pajak naik), baru dilunasi lewat
          Pengeluaran Manual seperti biasa (Dr Utang Pajak / Cr Bank) supaya saldo balik ke nol.
        </p>
      </div>

      <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Jenis Pajak</label>
            <select
              value={taxType}
              onChange={(e) => setTaxType(e.target.value as TaxType)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {TAX_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Jumlah Kewajiban
            </label>
            <input
              type="number"
              min={0}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Catatan (mis. masa/periode pajak)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mis. PPh 25 masa Juli 2026"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}
        {successMsg && (
          <div className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{successMsg}</div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
          >
            {submitting ? 'Menyimpan...' : 'Catat Kewajiban'}
          </button>
        </div>
      </div>

      {/* Riwayat */}
      <div className="mt-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-gray-900">Riwayat Pengakuan Kewajiban Pajak</h2>
        <p className="mb-4 text-xs text-gray-500">
          Ini cuma pengakuan (akrual) — pelunasannya tetap dicatat terpisah lewat Pengeluaran Manual.
        </p>

        {historyLoading ? (
          <div className="py-8 text-center text-sm text-gray-400">Memuat riwayat...</div>
        ) : history.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">
            Belum ada kewajiban pajak yang dicatat.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {history.map((h) => {
              const isExpanded = expandedId === h.id;
              const line = h.lines[0];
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
                    {line && (
                      <p className="shrink-0 text-sm font-semibold text-gray-900">
                        {fmt(Number(line.amount))}
                      </p>
                    )}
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
