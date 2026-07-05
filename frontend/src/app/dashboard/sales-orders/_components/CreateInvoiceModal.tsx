'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import type { SalesOrder } from '@/lib/types';

interface Props {
  order: SalesOrder;
  onDone: () => void;
  onCancel: () => void;
}

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function CreateInvoiceModal({ order, onDone, onCancel }: Props) {
  const router = useRouter();
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    setLoading(true);
    try {
      await api.post(`/invoices/from-sales-order/${order.id}`, {
        dueDate: dueDate || undefined,
        note: note || undefined,
      });
      onDone();
      router.push('/dashboard/invoices');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-1 text-lg font-semibold text-gray-900">
          Buat Invoice
        </h3>
        <p className="mb-4 text-xs text-gray-400">
          Dari SO: {order.salesOrderNo}
        </p>

        {/* Ringkasan */}
        <div className="mb-4 rounded-lg bg-gray-50 p-3 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>Customer</span>
            <span className="font-medium text-gray-900">{order.customer.name}</span>
          </div>
          <div className="mt-1 flex justify-between text-gray-600">
            <span>Subtotal</span>
            <span>{formatRupiah(order.subtotal)}</span>
          </div>
          <div className="mt-1 flex justify-between text-gray-600">
            <span>Diskon</span>
            <span>- {formatRupiah(order.discount)}</span>
          </div>
          <div className="mt-1 flex justify-between text-gray-600">
            <span>Pajak</span>
            <span>{formatRupiah(order.tax)}</span>
          </div>
          <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-semibold text-gray-900">
            <span>Grand Total</span>
            <span>{formatRupiah(order.grandTotal)}</span>
          </div>
        </div>

        <div className="mb-4 rounded-lg bg-yellow-50 px-3 py-2 text-xs text-yellow-700">
          ⚠ Stok produk akan berkurang otomatis saat invoice ini diterbitkan (barang dikirim).
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Jatuh Tempo
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Catatan
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan invoice (opsional)"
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
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Membuat...' : 'Buat Invoice'}
          </button>
        </div>
      </div>
    </div>
  );
}