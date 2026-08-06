'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import api from '@/lib/api';
import CurrencyInput from '@/components/CurrencyInput';
import type { OpeningBalanceItem } from '@/lib/types';
import OpeningBalanceItemModal from './_components/OpeningBalanceItemModal';
import SettlementModal from './_components/SettlementModal';

const fmt = (n: number) =>
  n.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });

interface CashAccount {
  code: string;
  name: string;
  amount: number;
  asOfDate: string | null;
}

// Saldo awal saat mulai pakai sistem ini (migrasi dari sistem lama).
// Kas & Bank diisi per akun bank (dijurnal sungguhan ke GL, Dr Bank / Kr Laba
// Belum Dibagi, supaya muncul benar di Buku Besar per bank). Piutang/Hutang
// per-item (per pelanggan/vendor) supaya bisa dilunasi bertahap dan otomatis
// masuk ke Neraca, Cashflow, AR/AP Aging, dan Lap. Pemasukan/Pengeluaran.
// Persediaan tidak di sini — sudah otomatis benar lewat Inventory > Stock In.
export default function OpeningBalancePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({ asOfDate: '', note: '' });
  const [cashAccounts, setCashAccounts] = useState<CashAccount[]>([]);
  const [cashAmounts, setCashAmounts] = useState<Record<string, string>>({});

  const [items, setItems] = useState<OpeningBalanceItem[]>([]);
  const [showAddModal, setShowAddModal] = useState<'RECEIVABLE' | 'PAYABLE' | null>(null);
  const [settlementTarget, setSettlementTarget] = useState<OpeningBalanceItem | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [obRes, itemsRes, cashRes] = await Promise.all([
        api.get('/opening-balance'),
        api.get('/opening-balance-items'),
        api.get('/opening-balance/cash-accounts'),
      ]);
      setForm({
        asOfDate: obRes.data.asOfDate
          ? obRes.data.asOfDate.split('T')[0]
          : new Date().toISOString().split('T')[0],
        note: obRes.data.note ?? '',
      });
      setItems(itemsRes.data);
      setCashAccounts(cashRes.data);
      setCashAmounts(
        Object.fromEntries(cashRes.data.map((a: CashAccount) => [a.code, String(a.amount)])),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const set = (field: keyof typeof form, value: string) =>
    setForm((p) => ({ ...p, [field]: value }));

  const setCashAmount = (code: string, value: string) =>
    setCashAmounts((p) => ({ ...p, [code]: value }));

  const totalCash = Object.values(cashAmounts).reduce((s, v) => s + (Number(v) || 0), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await api.put('/opening-balance', {
        asOfDate: form.asOfDate || undefined,
        note: form.note || undefined,
      });
      await api.put('/opening-balance/cash-accounts', {
        asOfDate: form.asOfDate || new Date().toISOString().split('T')[0],
        accounts: cashAccounts.map((a) => ({
          code: a.code,
          amount: Number(cashAmounts[a.code]) || 0,
        })),
      });
      setMessage('Saldo awal berhasil disimpan.');
      fetchAll();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal menyimpan saldo awal');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (item: OpeningBalanceItem) => {
    if (!confirm(`Hapus item "${item.description}"?`)) return;
    try {
      await api.delete(`/opening-balance-items/${item.id}`);
      fetchAll();
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Gagal menghapus');
    }
  };

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

  const receivableItems = items.filter((i) => i.type === 'RECEIVABLE');
  const payableItems = items.filter((i) => i.type === 'PAYABLE');
  const totalReceivables = receivableItems.reduce((s, i) => s + i.remaining, 0);
  const totalPayables = payableItems.reduce((s, i) => s + i.remaining, 0);
  const netOpening = totalCash + totalReceivables - totalPayables;

  const renderItemTable = (
    list: OpeningBalanceItem[],
    type: 'RECEIVABLE' | 'PAYABLE',
  ) => (
    <div className="rounded-xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-gray-800">
            {type === 'RECEIVABLE' ? 'Piutang Awal' : 'Hutang Awal'}
          </p>
          <p className="text-xs text-gray-400">
            Sisa: {fmt(type === 'RECEIVABLE' ? totalReceivables : totalPayables)}
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(type)}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
        >
          + Tambah
        </button>
      </div>
      {list.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-gray-400">
          Belum ada {type === 'RECEIVABLE' ? 'piutang' : 'hutang'} awal.
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-4 py-2">{type === 'RECEIVABLE' ? 'Pelanggan' : 'Vendor'}</th>
              <th className="px-4 py-2">Deskripsi</th>
              <th className="px-4 py-2">Tanggal</th>
              <th className="px-4 py-2 text-right">Nominal Awal</th>
              <th className="px-4 py-2 text-right">Sisa</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {list.map((item) => {
              const party = type === 'RECEIVABLE' ? item.customer : item.vendor;
              const lunas = item.remaining <= 0.0001;
              return (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-medium text-gray-900">
                    {party ? `${party.code} — ${party.name}` : '-'}
                  </td>
                  <td className="px-4 py-2 text-gray-600">{item.description}</td>
                  <td className="px-4 py-2 text-xs text-gray-500">{fmtDate(item.originalDate)}</td>
                  <td className="px-4 py-2 text-right text-gray-700">{fmt(item.amount)}</td>
                  <td className="px-4 py-2 text-right font-semibold text-gray-900">
                    {lunas ? (
                      <span className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                        Lunas
                      </span>
                    ) : (
                      fmt(item.remaining)
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center justify-end gap-2">
                      {!lunas && (
                        <button
                          onClick={() => setSettlementTarget(item)}
                          className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                        >
                          Catat {type === 'RECEIVABLE' ? 'Pelunasan' : 'Pembayaran'}
                        </button>
                      )}
                      {item.settledAmount === 0 && (
                        <button
                          onClick={() => handleDeleteItem(item)}
                          className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div>
      <Header title="Saldo Awal" />
      <div className="p-6 space-y-6">
        <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
          💡 Diisi <strong>satu kali</strong> saat mulai pakai sistem ini, untuk
          bawa saldo dari sistem/pembukuan lama. Kas &amp; Bank diisi per akun
          (dijurnal langsung ke Buku Besar); Piutang/Hutang diisi per
          pelanggan/vendor di bawah supaya bisa dilunasi bertahap dan otomatis
          masuk ke Neraca, Cashflow, AR/AP Aging, serta Lap.
          Pemasukan/Pengeluaran. Persediaan tidak perlu diisi di sini — input
          lewat <strong>Inventory &gt; Stock In</strong>.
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
          <>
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

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Kas &amp; Bank per Akun
                </label>
                {cashAccounts.length === 0 ? (
                  <p className="text-sm text-gray-400">Tidak ada akun kas/bank aktif.</p>
                ) : (
                  <div className="space-y-2">
                    {cashAccounts.map((acc) => (
                      <div key={acc.code} className="flex items-center gap-3">
                        <div className="w-48 shrink-0 text-sm text-gray-600">
                          <span className="font-mono text-xs text-gray-400">{acc.code}</span>{' '}
                          {acc.name}
                        </div>
                        <CurrencyInput
                          value={cashAmounts[acc.code] ?? '0'}
                          onChange={(v) => setCashAmount(acc.code, v)}
                          placeholder="0"
                          className={inputCls}
                        />
                      </div>
                    ))}
                  </div>
                )}
                <p className="mt-1 text-xs text-gray-400">
                  Total Kas &amp; Bank: {fmt(totalCash)}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Catatan</label>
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
                  <span>Modal Awal (Kas + Sisa Piutang - Sisa Hutang)</span>
                  <span>{fmt(netOpening)}</span>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Kas & Bank'}
                </button>
              </div>
            </form>

            {renderItemTable(receivableItems, 'RECEIVABLE')}
            {renderItemTable(payableItems, 'PAYABLE')}
          </>
        )}
      </div>

      {showAddModal && (
        <OpeningBalanceItemModal
          type={showAddModal}
          onDone={() => { setShowAddModal(null); fetchAll(); }}
          onCancel={() => setShowAddModal(null)}
        />
      )}

      {settlementTarget && (
        <SettlementModal
          item={settlementTarget}
          onDone={() => { setSettlementTarget(null); fetchAll(); }}
          onCancel={() => setSettlementTarget(null)}
        />
      )}
    </div>
  );
}
