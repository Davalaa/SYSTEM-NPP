'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import ItemLinesEditor, {
  emptyLine,
  lineTotal,
  type LineItem,
} from '@/components/ItemLinesEditor';
import type { Product, Vendor } from '@/lib/types';

interface Props {
  onDone: () => void;
  onCancel: () => void;
}

const fmt = (n: number) =>
  n.toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });

// Buat Purchase Order langsung — tanpa melalui Purchase Request.
export default function POFormModal({ onDone, onCancel }: Props) {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [vendorId, setVendorId] = useState('');
  const [orderDate, setOrderDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [note, setNote] = useState('');
  const [items, setItems] = useState<LineItem[]>([emptyLine()]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/vendors'), api.get('/products')]).then(
      ([v, p]) => {
        setVendors(v.data);
        setProducts(p.data);
      },
    );
  }, []);

  const subtotal = items.reduce((s, it) => s + lineTotal(it), 0);

  const handleSubmit = async () => {
    setError('');

    if (!vendorId) return setError('Vendor wajib dipilih');
    const validItems = items.filter((it) => it.productId);
    if (validItems.length === 0)
      return setError('Minimal satu item PO harus diisi');

    const payload = {
      vendorId,
      orderDate: orderDate || undefined,
      note: note || undefined,
      items: validItems.map((it) => ({
        productId: it.productId,
        quantity: Number(it.quantity),
        unit: it.unit || undefined,
        price: Number(it.price) || 0,
        discount: Number(it.discount) || 0,
      })),
    };

    setLoading(true);
    try {
      await api.post('/purchase-orders', payload);
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          Buat Purchase Order Langsung
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          PO dibuat langsung tanpa melalui Purchase Request.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-4 grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Vendor *
            </label>
            <SearchableSelect
              options={vendors.map((v) => ({
                value: v.id,
                label: `${v.code} — ${v.name}`,
              }))}
              value={vendorId}
              onChange={setVendorId}
              placeholder="Pilih vendor..."
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Tanggal Order
            </label>
            <input
              type="date"
              title="Tanggal order"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700">
          Item PO *
        </label>
        <ItemLinesEditor
          items={items}
          onChange={setItems}
          products={products}
          defaultPriceField="purchasePrice"
          showTax={false}
          showBatch={false}
        />

        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="flex-1">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Catatan
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Catatan (opsional)"
              className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="w-64 rounded-lg bg-gray-50 p-3 text-sm">
            <div className="flex justify-between border-t border-gray-200 pt-2 font-semibold text-gray-900">
              <span>Grand Total</span>
              <span>{fmt(subtotal)}</span>
            </div>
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
            {loading ? 'Menyimpan...' : 'Simpan Purchase Order'}
          </button>
        </div>
      </div>
    </div>
  );
}
