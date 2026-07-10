'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api from '@/lib/api';

// Saldo awal saat mulai pakai sistem ini (migrasi dari sistem lama).
// Dipakai untuk menambah Kas/Piutang/Hutang di Neraca & Cashflow supaya
// tidak dianggap mulai dari nol. Persediaan tidak di sini — sudah otomatis
// benar lewat Inventory > Stock In.
export default function OpeningBalancePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    asOfDate: '',
    cashAndBank: '',
    receivables: '',
    payables: '',
    note: '',
  });

  useEffect(() => {
    api
      .get('/opening-balance')
      .then((res) => {
        setForm({
          asOfDate: res.data.asOfDate
            ? res.data.asOfDate.split('T')[0]
            : new Date().toISOString().split('T')[0],
          cashAndBank: String(res.data.cashAndBank ?? 0),
          receivables: String(res.data.receivables ?? 0),
          payables: String(res.data.payables ?? 0),
          note: res.data.note ?? '',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (field: keyof typeof form, value: string) =>
    setForm((p) => ({ ...p, [field]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await api.put('/opening-balance', {
        asOfDate: form.asOfDate || undefined,
        cashAndBank: Number(form.cashAndBank) || 0,
        receivables: Number(form.receivables) || 0,
        payables: Number(form.payables) || 0,
        note: form.note || undefined,
      });
      setMessage('Saldo awal berhasil disimpan.');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal menyimpan saldo awal');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

  const netOpening =
    (Number(form.cashAndBank) || 0) +
    (Number(form.receivables) || 0) -
    (Number(form.payables) || 0);

  return (
    <div>
      <Header title="Saldo Awal" />
      <div className="p-6">
        <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
          💡 Diisi <strong>satu kali</strong> saat mulai pakai sistem ini, untuk
          bawa saldo dari sistem/pembukuan lama. Nilainya otomatis ditambahkan
          ke laporan Neraca &amp; Cashflow (Kas/Piutang/Hutang) mulai dari
          tanggal &quot;Berlaku Sejak&quot; di bawah. Persediaan tidak perlu
          diisi di sini — input lewat{' '}
          <strong>Inventory &gt; Stock In</strong> per produk supaya batch &amp;
          ED-nya juga tercatat benar.
        </div>

        {message && (
          <div className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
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
                value={form.asOfDate}
                onChange={(e) => set('asOfDate', e.target.value)}
                className={inputCls}
              />
              <p className="mt-1 text-xs text-gray-400">
                Laporan dengan tanggal sebelum ini tidak akan ikut memakai saldo awal ini.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Kas &amp; Bank
                </label>
                <input
                  type="number"
                  value={form.cashAndBank}
                  onChange={(e) => set('cashAndBank', e.target.value)}
                  placeholder="0"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Piutang Usaha
                </label>
                <input
                  type="number"
                  value={form.receivables}
                  onChange={(e) => set('receivables', e.target.value)}
                  placeholder="0"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Hutang Usaha
                </label>
                <input
                  type="number"
                  value={form.payables}
                  onChange={(e) => set('payables', e.target.value)}
                  placeholder="0"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Catatan
              </label>
              <textarea
                value={form.note}
                onChange={(e) => set('note', e.target.value)}
                rows={2}
                placeholder="Mis. sumber angka, tanggal migrasi dari sistem lama, dll (opsional)"
                className={`${inputCls} resize-none`}
              />
            </div>

            <div className="rounded-lg bg-gray-50 p-3 text-sm">
              <div className="flex justify-between font-semibold text-gray-900">
                <span>Modal Awal (Kas + Piutang - Hutang)</span>
                <span>
                  {netOpening.toLocaleString('id-ID', {
                    style: 'currency',
                    currency: 'IDR',
                    maximumFractionDigits: 0,
                  })}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Saldo Awal'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
