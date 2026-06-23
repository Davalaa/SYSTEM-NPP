'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { Product, ProductCategory } from '@/lib/types';

interface Props {
  initial?: Product | null;
  onSubmit: (data: Partial<Product>) => Promise<void>;
  onCancel: () => void;
}

export default function ProductForm({ initial, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    categoryId: '',
    unit: '',
    purchasePrice: 0,
    sellingPrice: 0,
    minimumStock: 0,
  });
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Load daftar kategori saat form dibuka
  useEffect(() => {
    api.get('/product-categories').then((res) => setCategories(res.data));
  }, []);

  useEffect(() => {
    if (initial) {
      setForm({
        code: initial.code ?? '',
        name: initial.name ?? '',
        description: initial.description ?? '',
        categoryId: initial.categoryId ?? '',
        unit: initial.unit ?? '',
        purchasePrice: initial.purchasePrice ?? 0,
        sellingPrice: initial.sellingPrice ?? 0,
        minimumStock: initial.minimumStock ?? 0,
      });
    }
  }, [initial]);

  const set = (field: string, value: string | number) =>
    setForm((prev) => ({ ...prev, [field]: value }));

const handleSubmit = async () => {
  setError('');

  if (!form.code.trim()) return setError('Kode produk wajib diisi');
  if (!form.name.trim()) return setError('Nama produk wajib diisi');
  if (!form.unit.trim()) return setError('Satuan wajib diisi');
  if (!form.categoryId) return setError('Kategori wajib dipilih');

  setLoading(true);

  try {
    await onSubmit({
      ...form,
      purchasePrice: Number(form.purchasePrice || 0),
      sellingPrice: Number(form.sellingPrice || 0),
      minimumStock: Number(form.minimumStock || 0),
    });
  } catch (err: any) {
    const message = err.response?.data?.message;

    if (Array.isArray(message)) {
      setError(message.join(', '));
    } else {
      setError(message ?? 'Terjadi kesalahan');
    }
  } finally {
    setLoading(false);
  }
};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">
          {initial ? 'Edit Produk' : 'Tambah Produk'}
        </h3>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {/* Kode & Nama */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Kode Produk*
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => set('code', e.target.value)}
                placeholder="PRD-001"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Satuan*
              </label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => set('unit', e.target.value)}
                placeholder="pcs / box / lusin"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Nama Produk*
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Masker Medis 3 Ply"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kategori*
            </label>
            <select
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih Kategori --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Deskripsi
            </label>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Deskripsi produk (opsional)"
              rows={2}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Harga */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Harga Beli (Rp)
              </label>
              <input
                type="number"
                value={form.purchasePrice}
                onChange={(e) => set('purchasePrice', Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Harga Jual (Rp)
              </label>
              <input
                type="number"
                value={form.sellingPrice}
                onChange={(e) => set('sellingPrice', Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Margin otomatis */}
          {form.purchasePrice > 0 && form.sellingPrice > 0 && (
            <div className="rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-700">
              Margin:{' '}
              <span className="font-semibold">
                {(
                  ((form.sellingPrice - form.purchasePrice) /
                    form.purchasePrice) *
                  100
                ).toFixed(1)}
                %
              </span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Minimum Stok
            </label>
            <input
              type="number"
              value={form.minimumStock}
              onChange={(e) => set('minimumStock', Number(e.target.value))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Batal
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}