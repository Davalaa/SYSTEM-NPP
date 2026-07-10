'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { SalesOrder, Warehouse } from '@/lib/types';

interface Props {
  order: SalesOrder;
  onDone: () => void;
  onCancel: () => void;
}

export default function ConfirmSOModal({ order, onDone, onCancel }: Props) {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState(order.warehouseId ?? '');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/warehouses').then((res) => setWarehouses(res.data));
  }, []);

  const handleSubmit = async () => {
    setError('');
    if (!warehouseId) return setError('Gudang wajib dipilih');

    setLoading(true);
    try {
      await api.post(`/sales-orders/${order.id}/confirm`, {
        warehouseId,
        note: note || undefined,
      });
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-1 text-lg font-semibold text-gray-900">Konfirmasi Sales Order</h3>
        <p className="mb-4 text-xs text-gray-400">{order.salesOrderNo}</p>

        {/* Ringkasan item */}
        <div className="mb-4 rounded-lg bg-gray-50 p-3">
          <p className="mb-2 text-xs font-semibold uppercase text-gray-500">Item yang akan divalidasi ketersediaan stoknya:</p>
          <ul className="space-y-1">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between text-sm text-gray-700">
                <span>{item.product.name}</span>
                <span className="font-medium">{Number(item.quantity)} {item.product.unit}</span>
              </li>
            ))}
          </ul>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Gudang Asal Stok*
            </label>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih Gudang --</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Catatan
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan konfirmasi (opsional)"
              rows={2}
              className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
          ℹ Konfirmasi hanya memvalidasi ketersediaan stok di gudang yang dipilih. Stok baru
          benar-benar berkurang saat <strong>invoice diterbitkan</strong> (barang dikirim).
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
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? 'Memproses...' : 'Konfirmasi Sales Order'}
          </button>
        </div>
      </div>
    </div>
  );
}