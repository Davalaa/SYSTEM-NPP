'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import CurrencyInput from '@/components/CurrencyInput';

const UTANG_PPN_CODE = '22060000';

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

interface TrialBalanceRow {
  code: string;
  name: string;
  balance: number;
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

export default function PpnTab() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [preview, setPreview] = useState<PpnPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [buktiSetorNo, setBuktiSetorNo] = useState('');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const [history, setHistory] = useState<PpnHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Saldo Utang PPN (22060000) — hasil kurang bayar settlement yang belum
  // dilunasi. Terpisah dari settlement itu sendiri: settlement cuma netting
  // Masukan vs Keluaran, pembayarannya dilakukan belakangan lewat sini.
  const [utangPpnBalance, setUtangPpnBalance] = useState(0);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [bankAccounts, setBankAccounts] = useState<CoaAccount[]>([]);

  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payDescription, setPayDescription] = useState('Bayar Utang PPN');
  const [payBankId, setPayBankId] = useState('');
  const [payNote, setPayNote] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState('');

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

  const fetchBalance = useCallback(async () => {
    setBalanceLoading(true);
    try {
      const res = await api.get('/accounting/trial-balance');
      const row = (res.data as TrialBalanceRow[]).find((a) => a.code === UTANG_PPN_CODE);
      setUtangPpnBalance(row?.balance ?? 0);
    } catch {
      // biarkan 0 kalau gagal, bukan blocker utama halaman
    } finally {
      setBalanceLoading(false);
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
    fetchBalance();
    fetchBankAccounts();
  }, [fetchHistory, fetchBalance, fetchBankAccounts]);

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
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal menghitung PPN');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;

    setConfirming(true);
    setError('');
    try {
      await api.post('/accounting/ppn-settlement/confirm', {
        month,
        year,
        buktiSetorNo: buktiSetorNo || undefined,
        note: note || undefined,
      });
      setSuccessMsg(
        `PPN periode ${MONTHS[month - 1]} ${year} berhasil ${
          preview.kurangBayar > 0 ? 'di-settle (masuk Utang PPN)' : 'dikompensasikan'
        } & dijurnal.`,
      );
      setPreview(null);
      setBuktiSetorNo('');
      setNote('');
      fetchHistory();
      fetchBalance();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal memproses PPN');
    } finally {
      setConfirming(false);
    }
  };

  const openPayModal = () => {
    setPayAmount(String(Math.round(utangPpnBalance)));
    setPayDate(new Date().toISOString().split('T')[0]);
    setPayDescription('Bayar Utang PPN');
    setPayNote('');
    setPayError('');
    setPayBankId(bankAccounts[0]?.id ?? '');
    setShowPayModal(true);
  };

  const handlePay = async () => {
    const amountNumber = Number(payAmount);
    if (!amountNumber || amountNumber <= 0) {
      setPayError('Nominal pembayaran harus lebih besar dari 0');
      return;
    }

    setPaySubmitting(true);
    setPayError('');
    try {
      await api.post('/manual-expenses', {
        date: payDate,
        description: payDescription || 'Bayar Utang PPN',
        accountCode: UTANG_PPN_CODE,
        accountName: 'Utang Pajak Pertambahan Nilai',
        cashBankAccountId: payBankId || undefined,
        amount: amountNumber,
        note: payNote || undefined,
      });
      setShowPayModal(false);
      fetchBalance();
    } catch (err: any) {
      setPayError(err.response?.data?.message ?? 'Gagal mencatat pembayaran');
    } finally {
      setPaySubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-gray-500">
          Netting PPN Masukan vs PPN Keluaran per periode (SPT Masa PPN). Kelebihan PPN Masukan
          dibawa ke Pajak Dibayar Dimuka untuk periode berikutnya; kekurangan masuk ke Utang
          PPN dulu (bukan langsung bayar) — pelunasannya dicatat terpisah lewat kartu saldo di
          bawah, sama pola akrual→bayar seperti PPh lainnya.
        </p>
      </div>

      {/* Saldo Utang PPN berjalan */}
      <div className="mb-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-gray-900">Saldo Utang PPN Saat Ini</h2>
        {balanceLoading ? (
          <div className="py-4 text-center text-sm text-gray-400">Memuat saldo...</div>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
            <div>
              <p className="text-xs text-gray-500">Utang Pajak Pertambahan Nilai (22060000)</p>
              <p className={`text-lg font-semibold ${utangPpnBalance > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                {fmt(utangPpnBalance)}
              </p>
            </div>
            {utangPpnBalance > 0 && (
              <button
                onClick={openPayModal}
                className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Bayar
              </button>
            )}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-gray-900">Settlement PPN Bulanan</h2>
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
                    <span className="text-red-700">Kurang Bayar (masuk Utang PPN)</span>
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
        <h2 className="mb-1 font-semibold text-gray-900">Riwayat Settlement PPN</h2>
        <p className="mb-4 text-xs text-gray-500">
          Semua periode yang sudah di-settle, biar tidak dobel dan mudah dicek ulang.
        </p>

        {historyLoading ? (
          <div className="py-8 text-center text-sm text-gray-400">Memuat riwayat...</div>
        ) : history.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">
            Belum ada settlement PPN yang diproses.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {history.map((h) => {
              const isExpanded = expandedHistoryId === h.id;
              const kurangBayarLine = h.lines.find((l) => l.creditAccount.code === UTANG_PPN_CODE);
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
                          Kurang Bayar {fmt(Number(kurangBayarLine.amount))}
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

      {/* Modal Bayar Utang PPN */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Bayar Utang PPN</h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Jurnal otomatis: Dr {UTANG_PPN_CODE} (Utang PPN) / Cr Bank yang dipilih.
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
                onClick={() => setShowPayModal(false)}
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
