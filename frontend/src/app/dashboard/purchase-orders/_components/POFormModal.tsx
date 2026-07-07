'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import type { Product, Vendor } from '@/lib/types';
import { convertQuantity, getUnitOptions } from '@/lib/unitConversion';

interface Props {
  onDone: () => void;
  onCancel: () => void;
}

interface POLineItem {
  productId: string;
  quantity: string;
  unit: string;
  price: string;
  discount: string;
}

const emptyLine = (): POLineItem => ({
  productId: '',
  quantity: '1',
  unit: '',
  price: '',
  discount: '0',
});

const lineTotal = (item: POLineItem): number => {
  const qty = Number(item.quantity) || 0;
  const price = Number(item.price) || 0;
  const disc = Number(item.discount) || 0;
  return qty * price * (1 - disc / 100);
};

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
  const [items, setItems] = useState<POLineItem[]>([emptyLine()]);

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

  const setItem = (index: number, patch: Partial<POLineItem>) => {
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, ...patch } : it)),
    );
  };

  const handleProductChange = (index: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    setItem(index, {
      productId,
      unit: product?.unit ?? '',
      price:
        product && !items[index].price
          ? String(Number(product.purchasePrice) || '')
          : items[index].price,
    });
  };

  const handleUnitChange = (index: number, newUnit: string) => {
    const item = items[index];
    const product = products.find((p) => p.id === item.productId);
    const options = getUnitOptions(product);
    const converted = convertQuantity(
      options,
      Number(item.quantity) || 0,
      item.unit,
      newUnit,
    );

    if (converted === null) {
      alert(
        `Tidak bisa dikonversi dari "${item.unit}" ke "${newUnit}" secara bulat. Gunakan satuan yang lebih kecil.`,
      );
      return;
    }

    setItem(index, { unit: newUnit, quantity: String(converted) });
  };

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

  const productOptions = products.map((p) => ({
    value: p.id,
    label: `${p.code} — ${p.name}`,
  }));

  const inputCls =
    'w-full rounded border border-gray-300 px-2 py-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none';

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
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700">
          Item PO *
        </label>
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
              <tr>
                <th className="px-2 py-2">No</th>
                <th className="px-2 py-2 min-w-[220px]">Item</th>
                <th className="px-2 py-2 w-20">Jumlah</th>
                <th className="px-2 py-2 w-24">Satuan</th>
                <th className="px-2 py-2 w-32">Harga</th>
                <th className="px-2 py-2 w-20">Disc %</th>
                <th className="px-2 py-2 w-32 text-right">Subtotal</th>
                <th className="px-2 py-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((item, index) => (
                <tr key={index} className="align-top">
                  <td className="px-2 py-2 text-gray-500">{index + 1}</td>
                  <td className="px-2 py-2">
                    <SearchableSelect
                      options={productOptions}
                      value={item.productId}
                      onChange={(v) => handleProductChange(index, v)}
                      placeholder="Pilih produk..."
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        setItem(index, { quantity: e.target.value })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <select
                      title="Satuan"
                      value={item.unit}
                      onChange={(e) => handleUnitChange(index, e.target.value)}
                      disabled={!item.productId}
                      className={inputCls}
                    >
                      {!item.unit && <option value="">-- pilih --</option>}
                      {getUnitOptions(
                        products.find((p) => p.id === item.productId),
                      ).map((o) => (
                        <option key={o.unitName} value={o.unitName}>
                          {o.unitName}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      min={0}
                      value={item.price}
                      onChange={(e) =>
                        setItem(index, { price: e.target.value })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={item.discount}
                      onChange={(e) =>
                        setItem(index, { discount: e.target.value })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-2 text-right text-gray-900">
                    {fmt(lineTotal(item))}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        setItems(items.filter((_, i) => i !== index))
                      }
                      disabled={items.length === 1}
                      className="rounded px-1.5 py-0.5 text-xs text-red-500 hover:bg-red-50 disabled:opacity-30"
                      title="Hapus baris"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t border-gray-100 bg-gray-50 px-3 py-2">
            <button
              type="button"
              onClick={() => setItems([...items, emptyLine()])}
              className="text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              + Tambah Baris
            </button>
          </div>
        </div>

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
