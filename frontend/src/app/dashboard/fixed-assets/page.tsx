'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';

interface FixedAsset {
  id: string;
  name: string;
  accountCode: string;
  accountName: string;
  source: 'NEW_PURCHASE' | 'OPENING_BALANCE';
  acquisitionDate: string;
  acquisitionCost: number;
  initialAccumulatedDepreciation: number;
  cashBankAccount?: { code: string; name: string } | null;
  note?: string;
  createdBy?: { id: string; name: string };
  createdAt: string;
}

interface CoaAccount {
  id: string;
  code: string;
  name: string;
  isPostable: boolean;
  isActive: boolean;
}

// 5 jenis aset tetap sesuai sheet Neraca Excel — sengaja dibatasi (bukan
// dropdown COA bebas) karena cuma akun-akun ini yang punya baris tersendiri
// di Neraca Resmi.
const ASSET_TYPES = [
  { code: '18101000', name: 'Tanah' },
  { code: '18102000', name: 'Gedung' },
  { code: '18103000', name: 'Kendaraan' },
  { code: '18104000', name: 'Peralatan Kantor' },
  { code: '18105000', name: 'Perabot Kantor' },
];

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

const emptyForm = {
  name: '',
  accountCode: ASSET_TYPES[0].code,
  accountName: ASSET_TYPES[0].name,
  source: 'NEW_PURCHASE' as 'NEW_PURCHASE' | 'OPENING_BALANCE',
  acquisitionDate: new Date().toISOString().split('T')[0],
  acquisitionCost: '',
  initialAccumulatedDepreciation: '',
  cashBankAccountId: '',
  note: '',
};

export default function FixedAssetsPage() {
  const [assets, setAssets] = useState<FixedAsset[]>([]);
  const [bankAccounts, setBankAccounts] = useState<CoaAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FixedAsset | null>(null);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/fixed-assets');
      setAssets(r.data);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBankAccounts = useCallback(async () => {
    try {
      const r = await api.get('/accounting/coa');
      setBankAccounts(
        r.data.filter((a: CoaAccount) => a.isActive && a.isPostable && a.code.startsWith('12')),
      );
    } catch {
      // fallback: empty
    }
  }, []);

  useEffect(() => {
    fetchAssets();
    fetchBankAccounts();
  }, [fetchAssets, fetchBankAccounts]);

  const handleTypeChange = (code: string) => {
    const type = ASSET_TYPES.find((t) => t.code === code)!;
    setForm((p) => ({ ...p, accountCode: type.code, accountName: type.name }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFormLoading(true);
    try {
      await api.post('/fixed-assets', {
        name: form.name,
        accountCode: form.accountCode,
        accountName: form.accountName,
        source: form.source,
        acquisitionDate: form.acquisitionDate,
        acquisitionCost: Number(form.acquisitionCost),
        ...(form.source === 'OPENING_BALANCE'
          ? { initialAccumulatedDepreciation: Number(form.initialAccumulatedDepreciation) || 0 }
          : { cashBankAccountId: form.cashBankAccountId || undefined }),
        note: form.note || undefined,
      });
      setShowForm(false);
      setForm(emptyForm);
      fetchAssets();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal menyimpan aset tetap');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/fixed-assets/${deleteTarget.id}`);
    setDeleteTarget(null);
    fetchAssets();
  };

  const netBookValue = (a: FixedAsset) =>
    Number(a.acquisitionCost) - Number(a.initialAccumulatedDepreciation);

  const totalCost = assets.reduce((s, a) => s + Number(a.acquisitionCost), 0);
  const totalNetBook = assets.reduce((s, a) => s + netBookValue(a), 0);

  return (
    <div>
      <div className="border-b bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-gray-900">Aset Tetap</h1>
        <p className="mt-0.5 text-sm text-gray-500">
          Aset baru (dibeli sekarang) maupun aset lama (sudah ada sebelum sistem ini dipakai) —
          jurnal otomatis dibuat saat pencatatan.
        </p>
      </div>

      <div className="space-y-5 p-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Total Harga Perolehan</p>
            <p className="mt-1 text-lg font-bold text-gray-800">{fmt(totalCost)}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Total Nilai Buku (Net)</p>
            <p className="mt-1 text-lg font-bold text-gray-800">{fmt(totalNetBook)}</p>
          </div>
          <div className="col-span-2 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:col-span-1">
            <p className="text-xs text-gray-500">Jumlah Aset</p>
            <p className="mt-1 text-lg font-bold text-gray-800">{assets.length}</p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Tambah Aset
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-gray-400">Memuat...</div>
        ) : assets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center text-sm text-gray-400">
            Belum ada aset tetap yang dicatat
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left">Nama Aset</th>
                  <th className="px-4 py-3 text-left">Jenis</th>
                  <th className="px-4 py-3 text-left">Tanggal Perolehan</th>
                  <th className="px-4 py-3 text-right">Harga Perolehan</th>
                  <th className="px-4 py-3 text-right">Akm. Penyusutan</th>
                  <th className="px-4 py-3 text-right">Nilai Buku</th>
                  <th className="px-4 py-3 text-left">Sumber</th>
                  <th className="px-4 py-3 text-left">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {assets.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{a.name}</td>
                    <td className="px-4 py-3 text-gray-600">{a.accountName}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {new Date(a.acquisitionDate).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-900">{fmt(Number(a.acquisitionCost))}</td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {fmt(Number(a.initialAccumulatedDepreciation))}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{fmt(netBookValue(a))}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {a.source === 'NEW_PURCHASE' ? (
                        <>Beli Baru{a.cashBankAccount ? ` — ${a.cashBankAccount.name}` : ' — Bank BNI'}</>
                      ) : (
                        'Saldo Awal'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setDeleteTarget(a)}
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
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Tambah Aset Tetap</h2>
            </div>
            <form onSubmit={handleCreate} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Sumber Aset *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, source: 'NEW_PURCHASE' }))}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                      form.source === 'NEW_PURCHASE'
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-gray-300 text-gray-600'
                    }`}
                  >
                    💳 Beli Baru
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, source: 'OPENING_BALANCE' }))}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                      form.source === 'OPENING_BALANCE'
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-gray-300 text-gray-600'
                    }`}
                  >
                    🏁 Aset Lama (Saldo Awal)
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-gray-500">
                  {form.source === 'NEW_PURCHASE'
                    ? 'Ada arus kas keluar dari bank/kas sekarang.'
                    : 'Aset yang sudah dimiliki perusahaan sebelum sistem ini dipakai — tidak ada arus kas.'}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Nama Aset *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Contoh: Toyota Avanza B 1234 XY"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Jenis Aset *</label>
                <select
                  value={form.accountCode}
                  onChange={(e) => handleTypeChange(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  {ASSET_TYPES.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Tanggal Perolehan *</label>
                <input
                  type="date"
                  required
                  value={form.acquisitionDate}
                  onChange={(e) => setForm((p) => ({ ...p, acquisitionDate: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Harga Perolehan (Rp) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.acquisitionCost}
                  onChange={(e) => setForm((p) => ({ ...p, acquisitionCost: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              {form.source === 'NEW_PURCHASE' ? (
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Keluar Dari Bank/Kas</label>
                  <select
                    value={form.cashBankAccountId}
                    onChange={(e) => setForm((p) => ({ ...p, cashBankAccountId: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">(Default Bank BNI)</option>
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} - {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Akumulasi Penyusutan s/d Saat Ini
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.initialAccumulatedDepreciation}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, initialAccumulatedDepreciation: e.target.value }))
                    }
                    placeholder="0 kalau belum tahu / belum pernah disusutkan"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-gray-500">
                    Nilai buku bersih = Harga Perolehan − Akumulasi Penyusutan ini.
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Catatan</label>
                <input
                  type="text"
                  value={form.note}
                  onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700">
                {form.source === 'NEW_PURCHASE' ? (
                  <>
                    💡 Jurnal otomatis: <strong>Dr {form.accountName}</strong> /{' '}
                    <strong>
                      Kr{' '}
                      {bankAccounts.find((b) => b.id === form.cashBankAccountId)?.name ?? 'Bank BNI'}
                    </strong>
                  </>
                ) : (
                  <>
                    💡 Jurnal otomatis: <strong>Dr {form.accountName}</strong> /{' '}
                    <strong>Kr Akumulasi Penyusutan</strong> (kalau diisi) +{' '}
                    <strong>Kr Laba Belum Dibagi</strong> (sisa nilai buku)
                  </>
                )}
              </div>

              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setForm(emptyForm);
                  }}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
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
            <h3 className="font-semibold text-gray-900">Hapus Aset Tetap?</h3>
            <p className="mt-2 text-sm text-gray-600">
              {deleteTarget.name} — {fmt(Number(deleteTarget.acquisitionCost))}
            </p>
            <p className="mt-1 text-xs text-orange-600">
              Jurnal terkait akan ikut terhapus (termasuk kalau sudah ada penyusutan tercatat).
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>
              <button
                onClick={handleDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
