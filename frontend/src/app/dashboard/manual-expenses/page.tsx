'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import type { ManualExpense, ManualExpenseCategory } from '@/lib/types';

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

const CATEGORY_LABELS: Record<ManualExpenseCategory, string> = {
  FEE_MARKETING:      'Fee Marketing',
  BIAYA_OPERASIONAL:  'Biaya Operasional',
  BIAYA_ADMINISTRASI: 'Fee Administrasi',
  PPN:                'PPN',
  BIAYA_LAINNYA:      'Biaya Lainnya',
};

const CATEGORY_COLORS: Record<ManualExpenseCategory, string> = {
  FEE_MARKETING:      'bg-pink-100 text-pink-700',
  BIAYA_OPERASIONAL:  'bg-orange-100 text-orange-700',
  BIAYA_ADMINISTRASI: 'bg-blue-100 text-blue-700',
  PPN:                'bg-purple-100 text-purple-700',
  BIAYA_LAINNYA:      'bg-gray-100 text-gray-700',
};

export default function ManualExpensesPage() {
  const [expenses, setExpenses] = useState<ManualExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    description: '',
    category: 'FEE_MARKETING' as ManualExpenseCategory,
    amount: '',
    note: '',
  });
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ManualExpense | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/manual-expenses'); setExpenses(r.data); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFormLoading(true);
    try {
      await api.post('/manual-expenses', { ...form, amount: Number(form.amount) });
      setShowForm(false);
      setForm({ date: new Date().toISOString().split('T')[0], description: '', category: 'FEE_MARKETING', amount: '', note: '' });
      fetch();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal menyimpan pengeluaran');
    } finally { setFormLoading(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/manual-expenses/${deleteTarget.id}`);
    setDeleteTarget(null);
    fetch();
  };

  const totalByCategory = Object.keys(CATEGORY_LABELS).reduce((acc, cat) => {
    acc[cat] = expenses.filter(e => e.category === cat).reduce((s, e) => s + Number(e.amount), 0);
    return acc;
  }, {} as Record<string, number>);

  return (
    <div>
      <div className="border-b bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-gray-900">Pengeluaran Manual</h1>
        <p className="text-sm text-gray-500 mt-0.5">Fee marketing, biaya operasional, dan pengeluaran lainnya. Jurnal otomatis dibuat saat pencatatan.</p>
      </div>

      <div className="p-6 space-y-5">
        {/* Summary per kategori */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Object.entries(CATEGORY_LABELS).map(([cat, label]) => (
            <div key={cat} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs text-gray-500 truncate">{label}</p>
              <p className="mt-1 text-lg font-bold text-gray-800">{fmt(totalByCategory[cat] ?? 0)}</p>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Catat Pengeluaran
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-gray-400">Memuat...</div>
        ) : expenses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center text-sm text-gray-400">
            Belum ada pengeluaran yang dicatat
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left">Tanggal</th>
                  <th className="px-4 py-3 text-left">Deskripsi</th>
                  <th className="px-4 py-3 text-left">Kategori</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-left">Catatan</th>
                  <th className="px-4 py-3 text-left">Dicatat Oleh</th>
                  <th className="px-4 py-3 text-left">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {expenses.map((e) => (
                  <tr key={e.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                      {new Date(e.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">{e.description}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_COLORS[e.category]}`}>
                        {CATEGORY_LABELS[e.category]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{fmt(Number(e.amount))}</td>
                    <td className="px-4 py-3 text-gray-500 max-w-[160px] truncate">{e.note || '-'}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{e.createdBy?.name || '-'}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setDeleteTarget(e)}
                        className="rounded px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Catat Pengeluaran</h2>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal *</label>
                <input type="date" required value={form.date}
                  onChange={(e) => setForm(p => ({ ...p, date: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kategori *</label>
                <select value={form.category}
                  onChange={(e) => setForm(p => ({ ...p, category: e.target.value as ManualExpenseCategory }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none">
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi *</label>
                <input type="text" required value={form.description}
                  onChange={(e) => setForm(p => ({ ...p, description: e.target.value }))}
                  placeholder="Contoh: Fee marketing Januari 2025"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nominal (Rp) *</label>
                <input type="number" required min={1} value={form.amount}
                  onChange={(e) => setForm(p => ({ ...p, amount: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Catatan</label>
                <input type="text" value={form.note}
                  onChange={(e) => setForm(p => ({ ...p, note: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>
              {error && <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-600">{error}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">Batal</button>
                <button type="submit" disabled={formLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                  {formLoading ? 'Menyimpan...' : 'Simpan & Buat Jurnal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-semibold text-gray-900">Hapus Pengeluaran?</h3>
            <p className="mt-2 text-sm text-gray-600">{deleteTarget.description} — {fmt(Number(deleteTarget.amount))}</p>
            <p className="mt-1 text-xs text-orange-600">Catatan: jurnal yang sudah dibuat tidak akan terhapus otomatis.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setDeleteTarget(null)} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">Batal</button>
              <button onClick={handleDelete} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
