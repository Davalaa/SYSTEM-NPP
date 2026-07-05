'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { Product, Warehouse } from '@/lib/types';

interface Props {
  type: 'IN' | 'OUT' | 'ADJUSTMENT';
  onSubmit: () => void;
  onCancel: () => void;
}

const typeConfig = {
  IN: {
    title: 'Stock In',
    color: 'bg-green-600 hover:bg-green-700',
    label: 'Catat Masuk',
  },
  OUT: {
    title: 'Stock Out',
    color: 'bg-red-600 hover:bg-red-700',
    label: 'Catat Keluar',
  },
  ADJUSTMENT: {
    title: 'Adjustment Stok',
    color: 'bg-yellow-500 hover:bg-yellow-600',
    label: 'Simpan Adjustment',
  },
};

export default function StockForm({ type, onSubmit, onCancel }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

  const [form, setForm] = useState({
    productId: '',
    warehouseId: '',
    quantity: 0,
    batchNumber: '',
    expiryDate: '',
    unit: '',
    price: '',
    note: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/products'), api.get('/warehouses')])
      .then(([pRes, wRes]) => {
        setProducts(pRes.data);
        setWarehouses(wRes.data);
      })
      .catch(() => {
        setError('Gagal memuat data produk atau gudang');
      });
  }, []);

  const set = (field: string, value: string | number) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async () => {
    setError('');

    if (!form.productId) {
      return setError('Produk wajib dipilih');
    }

    if (!form.warehouseId) {
      return setError('Gudang wajib dipilih');
    }

    if (Number(form.quantity) <= 0) {
      return setError('Jumlah harus lebih dari 0');
    }

    setLoading(true);

    try {
      const endpoint =
        type === 'IN'
          ? '/inventory/stock-in'
          : type === 'OUT'
          ? '/inventory/stock-out'
          : '/inventory/stock-adjustment';

      const payload =
        type === 'ADJUSTMENT'
          ? {
              productId: form.productId,
              warehouseId: form.warehouseId,
              newQuantity: Number(form.quantity),
              note: form.note,
            }
          : type === 'IN'
            ? {
                productId: form.productId,
                warehouseId: form.warehouseId,
                quantity: Number(form.quantity),
                batchNumber: form.batchNumber || undefined,
                expiryDate: form.expiryDate || undefined,
                unit: form.unit || undefined,
                price: form.price ? Number(form.price) : undefined,
                note: form.note,
              }
            : {
                productId: form.productId,
                warehouseId: form.warehouseId,
                quantity: Number(form.quantity),
                batchNumber: form.batchNumber || undefined,
                note: form.note,
              };

      await api.post(endpoint, payload);

      onSubmit();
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

  const config = typeConfig[type];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">
          {config.title}
        </h3>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Produk*
            </label>

            <select
              value={form.productId}
              onChange={(e) => set('productId', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih Produk --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Gudang*
            </label>

            <select
              value={form.warehouseId}
              onChange={(e) => set('warehouseId', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih Gudang --</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Jumlah*
            </label>

            <input
              type="number"
              min={1}
              value={form.quantity}
              onChange={(e) => set('quantity', Number(e.target.value))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {type !== 'ADJUSTMENT' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  No. Batch{type === 'OUT' ? ' (opsional)' : ''}
                </label>
                <input
                  type="text"
                  value={form.batchNumber}
                  onChange={(e) => set('batchNumber', e.target.value)}
                  placeholder="Contoh: B2406A"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
              {type === 'IN' && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    ED (Expiry Date)
                  </label>
                  <input
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => set('expiryDate', e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {type === 'IN' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Satuan
                </label>
                <input
                  type="text"
                  value={form.unit}
                  onChange={(e) => set('unit', e.target.value)}
                  placeholder="btl / box / strip"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Harga
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.price}
                  onChange={(e) => set('price', e.target.value)}
                  placeholder="Harga beli per satuan"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Keterangan
            </label>

            <textarea
              value={form.note}
              onChange={(e) => set('note', e.target.value)}
              placeholder={
                type === 'IN'
                  ? 'Contoh: Terima barang dari PO-001'
                  : type === 'OUT'
                  ? 'Contoh: Pengiriman ke customer PT Maju'
                  : 'Contoh: Koreksi stok opname'
              }
              rows={2}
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
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${config.color}`}
          >
            {loading ? 'Menyimpan...' : config.label}
          </button>
        </div>
      </div>
    </div>
  );
}