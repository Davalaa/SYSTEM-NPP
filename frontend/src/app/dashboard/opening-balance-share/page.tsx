'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import api from '@/lib/api';
import CurrencyInput from '@/components/CurrencyInput';

const fmt = (n: number) =>
  n.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

interface ShareAccount {
  code: string;
  name: string;
  amount: number;
  asOfDate: string | null;
}

// Saldo awal modal saham per pemegang saham, diisi satu kali saat mulai
// pakai sistem ini. Dijurnal sungguhan ke GL (Dr Laba Belum Dibagi / Kr
// Saham-nama), pola sama persis dengan Saldo Awal Kas & Bank.
export default function OpeningBalanceSharePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
  const [shareAccounts, setShareAccounts] = useState<ShareAccount[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/opening-balance/share-accounts');
      setShareAccounts(res.data);
      setAmounts(
        Object.fromEntries(res.data.map((a: ShareAccount) => [a.code, String(a.amount)])),
      );
      const latestDate = res.data.find((a: ShareAccount) => a.asOfDate)?.asOfDate;
      if (latestDate) setAsOfDate(latestDate.split('T')[0]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const setAmount = (code: string, value: string) =>
    setAmounts((p) => ({ ...p, [code]: value }));

  const totalShare = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await api.put('/opening-balance/share-accounts', {
        asOfDate,
        accounts: shareAccounts.map((a) => ({
          code: a.code,
          amount: Number(amounts[a.code]) || 0,
        })),
      });
      setMessage('Saldo awal saham berhasil disimpan.');
      fetchAll();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal menyimpan saldo awal saham');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

  return (
    <div>
      <Header title="Saldo Awal Saham" />
      <div className="p-6 space-y-6">
        <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
          💡 Diisi <strong>satu kali</strong> saat mulai pakai sistem ini, untuk
          mencatat modal disetor per pemegang saham yang sudah ada sebelum
          sistem ini dipakai. Dijurnal langsung ke Buku Besar
          (Dr Laba Belum Dibagi / Kr akun Saham masing-masing), sama seperti
          pola Saldo Awal Kas &amp; Bank.
        </div>

        {message && (
          <div className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{message}</div>
        )}
        {error && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <form
            onSubmit={handleSave}
            className="max-w-2xl space-y-4 rounded-xl border border-gray-100 bg-white p-6 shadow-sm"
          >
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Berlaku Sejak
              </label>
              <input
                type="date"
                title="Berlaku sejak"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Modal Saham per Pemegang Saham
              </label>
              {shareAccounts.length === 0 ? (
                <p className="text-sm text-gray-400">Tidak ada akun saham aktif.</p>
              ) : (
                <div className="space-y-2">
                  {shareAccounts.map((acc) => (
                    <div key={acc.code} className="flex items-center gap-3">
                      <div className="w-56 shrink-0 text-sm text-gray-600">
                        <span className="font-mono text-xs text-gray-400">{acc.code}</span>{' '}
                        {acc.name}
                      </div>
                      <CurrencyInput
                        value={amounts[acc.code] ?? '0'}
                        onChange={(v) => setAmount(acc.code, v)}
                        placeholder="0"
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-1 text-xs text-gray-400">Total Modal Saham: {fmt(totalShare)}</p>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Saldo Awal Saham'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
