'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import CurrencyInput from '@/components/CurrencyInput';
import AnnualSettlementSection from './AnnualSettlementSection';

type TaxType = 'PPH_21' | 'PPH_23' | 'PPH_4A2' | 'PPH_25' | 'PPH_29' | 'PBB';
// Jenis pajak yang bisa diakrual manual lewat form "Catat Kewajiban Pajak" di
// bawah. PPh 29 SENGAJA tidak ada di sini — kurang bayar tahunan otomatis
// muncul dari Settlement Tahunan PPh Badan di bawah, bukan input manual.
//
// PPh 25 ADA di sini: akrualnya masuk ke Pajak Dimuka PPh 25 (16030000,
// aset — bukan beban), lalu pas dibayar lewat tombol "Bayar" di kartu saldo,
// Utang Pajak Pasal 25 balik ke nol karena sisi kredit & debitnya nyambung.
type AccruableTaxType = 'PPH_21' | 'PPH_23' | 'PPH_25' | 'PPH_4A2' | 'PBB';

const ACCRUABLE_TAX_TYPES: { value: AccruableTaxType; label: string }[] = [
  { value: 'PPH_21', label: 'PPh Pasal 21 — karyawan' },
  { value: 'PPH_23', label: 'PPh Pasal 23 — jasa' },
  { value: 'PPH_25', label: 'PPh Pasal 25 — angsuran PPh Badan' },
  { value: 'PPH_4A2', label: 'PPh Pasal 4(2) — final' },
  { value: 'PBB', label: 'PBB' },
];

// Semua jenis pajak yang punya akun Utang Pajak — dipakai buat kartu saldo
// & tombol Bayar (termasuk PPh 29 walau gak diakru manual, supaya saldo
// hasil Settlement Tahunan tetap kelihatan dan bisa dilunasi).
const TAX_TYPES: { value: TaxType; label: string; liabilityCode: string }[] = [
  { value: 'PPH_21', label: 'PPh Pasal 21 — karyawan', liabilityCode: '22010000' },
  { value: 'PPH_23', label: 'PPh Pasal 23 — jasa', liabilityCode: '22020000' },
  { value: 'PPH_4A2', label: 'PPh Pasal 4(2) — final', liabilityCode: '22030000' },
  { value: 'PPH_25', label: 'PPh Pasal 25 — angsuran PPh Badan', liabilityCode: '22040000' },
  { value: 'PPH_29', label: 'PPh Pasal 29 — kurang bayar PPh Badan', liabilityCode: '22050000' },
  { value: 'PBB', label: 'PBB', liabilityCode: '22070000' },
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

interface TrialBalanceRow {
  code: string;
  name: string;
  balance: number;
}

interface CoaAccount {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  isPostable: boolean;
}

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

export default function PphTab() {
  const [taxType, setTaxType] = useState<AccruableTaxType>('PPH_21');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [history, setHistory] = useState<TaxLiabilityEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [balances, setBalances] = useState<Map<string, TrialBalanceRow>>(new Map());
  const [balancesLoading, setBalancesLoading] = useState(true);

  const [bankAccounts, setBankAccounts] = useState<CoaAccount[]>([]);

  // Modal "Bayar"
  const [payTarget, setPayTarget] = useState<{ value: TaxType; label: string; liabilityCode: string } | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payDescription, setPayDescription] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payBankId, setPayBankId] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState('');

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

  const fetchBalances = useCallback(async () => {
    setBalancesLoading(true);
    try {
      const res = await api.get('/accounting/trial-balance');
      const map = new Map<string, TrialBalanceRow>();
      for (const row of res.data as TrialBalanceRow[]) map.set(row.code, row);
      setBalances(map);
    } catch {
      // biarkan kosong, kartu saldo cukup sembunyi kalau gagal
    } finally {
      setBalancesLoading(false);
    }
  }, []);

  const fetchBankAccounts = useCallback(async () => {
    try {
      const res = await api.get('/accounting/coa');
      const banks = (res.data as CoaAccount[]).filter(
        (a) => a.isActive && a.isPostable && (a.code.startsWith('121') || a.code.startsWith('122')),
      );
      setBankAccounts(banks);
    } catch {
      // fallback: default bank di backend
    }
  }, []);

  useEffect(() => {
    fetchHistory();
    fetchBalances();
    fetchBankAccounts();
  }, [fetchHistory, fetchBalances, fetchBankAccounts]);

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
      fetchBalances();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal mencatat kewajiban pajak');
    } finally {
      setSubmitting(false);
    }
  };

  const openPayModal = (t: { value: TaxType; label: string; liabilityCode: string }, saldo: number) => {
    setPayTarget(t);
    setPayAmount(String(Math.round(saldo)));
    setPayDate(new Date().toISOString().split('T')[0]);
    setPayDescription(`Bayar ${t.label}`);
    setPayNote('');
    setPayError('');
    setPayBankId(bankAccounts[0]?.id ?? '');
  };

  const closePayModal = () => setPayTarget(null);

  const handlePay = async () => {
    if (!payTarget) return;
    const amountNumber = Number(payAmount);
    if (!amountNumber || amountNumber <= 0) {
      setPayError('Nominal pembayaran harus lebih besar dari 0');
      return;
    }

    setPaySubmitting(true);
    setPayError('');
    try {
      const accountName = balances.get(payTarget.liabilityCode)?.name ?? payTarget.label;
      await api.post('/manual-expenses', {
        date: payDate,
        description: payDescription || `Bayar ${payTarget.label}`,
        accountCode: payTarget.liabilityCode,
        accountName,
        cashBankAccountId: payBankId || undefined,
        amount: amountNumber,
        note: payNote || undefined,
      });
      setPayTarget(null);
      fetchBalances();
    } catch (err: any) {
      setPayError(err.response?.data?.message ?? 'Gagal mencatat pembayaran');
    } finally {
      setPaySubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-6 space-y-2">
        <p className="text-sm text-gray-500">
          Dihitung manual oleh finance (cek Coretax dulu) sebelum dibayar. Catat di sini
          dulu (saldo Utang Pajak naik), baru dilunasi lewat tombol &quot;Bayar&quot; di
          kartu saldo di bawah supaya saldo balik ke nol.
        </p>
        <p className="text-sm text-gray-500">
          <strong>PPh 25</strong> khusus: akrualnya masuk ke akun Pajak Dimuka PPh 25 (aset,
          bukan beban) karena angsurannya nanti dipakai netting di Settlement Tahunan PPh
          Badan.{' '}
          <strong>PPh 29</strong> otomatis muncul dari Settlement Tahunan PPh Badan di bawah,
          gak perlu diakru manual di sini.
        </p>
      </div>

      {/* Saldo Utang Pajak berjalan */}
      <div className="mb-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-gray-900">Saldo Utang Pajak Saat Ini</h2>
        {balancesLoading ? (
          <div className="py-6 text-center text-sm text-gray-400">Memuat saldo...</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TAX_TYPES.map((t) => {
              const saldo = balances.get(t.liabilityCode)?.balance ?? 0;
              const isOwing = saldo > 0;
              return (
                <div
                  key={t.value}
                  className="flex items-center justify-between rounded-lg border border-gray-200 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs text-gray-500">{t.label}</p>
                    <p className={`text-sm font-semibold ${isOwing ? 'text-red-600' : saldo < 0 ? 'text-orange-500' : 'text-gray-400'}`}>
                      {fmt(saldo)}
                    </p>
                  </div>
                  {isOwing && (
                    <button
                      onClick={() => openPayModal(t, saldo)}
                      className="ml-2 shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      Bayar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AnnualSettlementSection onSettled={fetchBalances} />

      <div className="mt-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-gray-900">Catat Kewajiban Pajak</h2>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Jenis Pajak</label>
            <select
              value={taxType}
              onChange={(e) => setTaxType(e.target.value as AccruableTaxType)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {ACCRUABLE_TAX_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Jumlah Kewajiban
            </label>
            <CurrencyInput
              value={amount}
              onChange={(v) => setAmount(v)}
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
          Ini cuma pengakuan (akrual) — pelunasannya tetap dicatat terpisah lewat tombol &quot;Bayar&quot; di atas.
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

      {/* Modal Bayar */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Bayar {payTarget.label}</h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Jurnal otomatis: Dr {payTarget.liabilityCode} (Utang Pajak) / Cr Bank yang dipilih.
              </p>
            </div>
            <div className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Tanggal</label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Nominal (Rp)</label>
                <CurrencyInput
                  value={payAmount}
                  onChange={setPayAmount}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Deskripsi</label>
                <input
                  type="text"
                  value={payDescription}
                  onChange={(e) => setPayDescription(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Bayar Dari Bank/Kas</label>
                <select
                  value={payBankId}
                  onChange={(e) => setPayBankId(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">(Default Bank BNI)</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>{b.code} - {b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Catatan</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              {payError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{payError}</p>
              )}
            </div>
            <div className="flex justify-end gap-3 border-t px-6 py-4">
              <button
                onClick={closePayModal}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>
              <button
                onClick={handlePay}
                disabled={paySubmitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {paySubmitting ? 'Menyimpan...' : 'Bayar & Buat Jurnal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
