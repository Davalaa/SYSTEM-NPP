'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { Customer, Product, User } from '@/lib/types';

interface LineItem {
  productId: string;
  quantity: number;
  price: number;
  discount: number;
}

interface Props {
  onSubmit: () => void;
  onCancel: () => void;
}

const emptyLine = (): LineItem => ({
  productId: '',
  quantity: 1,
  price: 0,
  discount: 0,
});

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function QuotationForm({ onSubmit, onCancel }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const [form, setForm] = useState({
    customerId: '',
    salesId: '',
    validUntil: '',
    tax: 11,
    discount: 0,
    note: '',
  });

  const [items, setItems] = useState<LineItem[]>([emptyLine()]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/customers'),
      api.get('/products'),
      api.get('/users'),
    ]).then(([cRes, pRes, uRes]) => {
      setCustomers(cRes.data);
      setProducts(pRes.data);
      setUsers(uRes.data.filter((u: User) => u.status === 'ACTIVE'));
    });
  }, []);

  const subtotal = items.reduce((sum, item) => {
    const gross = item.quantity * item.price;
    return sum + gross * (1 - item.discount / 100);
  }, 0);

  const afterDiscount = subtotal - form.discount;
  const taxAmount = afterDiscount * (form.tax / 100);
  const grandTotal = afterDiscount + taxAmount;

  const setForm_ = (field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const setItem = (
    index: number,
    field: keyof LineItem,
    value: string | number,
  ) => {
    setItems((prev) => {
      const next = [...prev];
      const current = { ...next[index] };

      if (field === 'productId') {
        current.productId = String(value);

        const product = products.find((p) => p.id === value);

        // Penting: pastikan sellingPrice menjadi number
        current.price = Number(product?.sellingPrice ?? 0);
      }

      if (field === 'quantity') {
        current.quantity = Number(value || 0);
      }

      if (field === 'price') {
        current.price = Number(value || 0);
      }

      if (field === 'discount') {
        current.discount = Number(value || 0);
      }

      next[index] = current;
      return next;
    });
  };

  const addLine = () => {
    setItems((prev) => [...prev, emptyLine()]);
  };

  const removeLine = (index: number) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setError('');

    if (!form.customerId) {
      return setError('Customer wajib dipilih');
    }

    if (items.some((i) => !i.productId)) {
      return setError('Semua baris harus dipilih produknya');
    }

    if (items.some((i) => Number(i.quantity) <= 0)) {
      return setError('Jumlah harus lebih dari 0');
    }

    if (
      items.some(
        (i) => !Number.isFinite(Number(i.price)) || Number(i.price) < 0,
      )
    ) {
      return setError('Harga satuan harus berupa angka dan minimal 0');
    }

    const payload = {
      customerId: form.customerId,
      salesId: form.salesId || undefined,
      validUntil: form.validUntil || undefined,
      tax: Number(form.tax || 0),
      discount: Number(form.discount || 0),
      note: form.note || undefined,
      items: items.map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
        price: Number(item.price),
        discount: Number(item.discount || 0),
      })),
    };

    console.log('PAYLOAD QUOTATION:', payload);

    setLoading(true);

    try {
      await api.post('/quotations', payload);
      onSubmit();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 py-8">
      <div className="mx-4 w-full max-w-4xl rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-6 text-lg font-semibold text-gray-900">
          Buat Quotation Baru
        </h3>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Header */}
        <div className="mb-6 grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Customer*
            </label>
            <select
              value={form.customerId}
              onChange={(e) => setForm_('customerId', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih Customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Sales
            </label>
            <select
              value={form.salesId}
              onChange={(e) => setForm_('salesId', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih Sales (opsional) --</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} — {u.role.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Berlaku Sampai
            </label>
            <input
              type="date"
              value={form.validUntil}
              onChange={(e) => setForm_('validUntil', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Catatan
            </label>
            <input
              type="text"
              value={form.note}
              onChange={(e) => setForm_('note', e.target.value)}
              placeholder="Catatan tambahan (opsional)"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              PPN (%)
            </label>
            <input
              type="number"
              min={0}
              value={form.tax}
              onChange={(e) => setForm_('tax', Number(e.target.value))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Diskon Global (Rp)
            </label>
            <input
              type="number"
              min={0}
              value={form.discount}
              onChange={(e) => setForm_('discount', Number(e.target.value))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Line items */}
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-700">
              Item Produk
            </h4>
            <button
              onClick={addLine}
              className="text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              + Tambah Baris
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                <tr>
                  <th className="w-64 px-3 py-2 text-left">Produk</th>
                  <th className="w-24 px-3 py-2 text-right">Qty</th>
                  <th className="w-36 px-3 py-2 text-right">Harga Satuan</th>
                  <th className="w-24 px-3 py-2 text-right">Diskon %</th>
                  <th className="w-36 px-3 py-2 text-right">Subtotal</th>
                  <th className="w-8 px-3 py-2"></th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {items.map((item, index) => {
                  const lineTotal =
                    item.quantity * item.price * (1 - item.discount / 100);

                  return (
                    <tr key={index}>
                      <td className="px-3 py-2">
                        <select
                          value={item.productId}
                          onChange={(e) =>
                            setItem(index, 'productId', e.target.value)
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                        >
                          <option value="">-- Pilih --</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} — {p.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            setItem(index, 'quantity', Number(e.target.value))
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          value={item.price}
                          onChange={(e) =>
                            setItem(index, 'price', Number(e.target.value))
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item.discount}
                          onChange={(e) =>
                            setItem(index, 'discount', Number(e.target.value))
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-2 text-right font-medium text-gray-800">
                        {formatRupiah(lineTotal)}
                      </td>

                      <td className="px-3 py-2 text-center">
                        <button
                          onClick={() => removeLine(index)}
                          disabled={items.length === 1}
                          className="text-red-400 hover:text-red-600 disabled:opacity-30"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ringkasan */}
        <div className="mb-6 flex justify-end">
          <div className="w-72 space-y-1 rounded-lg bg-gray-50 p-4 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{formatRupiah(subtotal)}</span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>Diskon Global</span>
              <span>- {formatRupiah(form.discount)}</span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>PPN {form.tax}%</span>
              <span>{formatRupiah(taxAmount)}</span>
            </div>

            <div className="flex justify-between border-t border-gray-200 pt-1 font-semibold text-gray-900">
              <span>Grand Total</span>
              <span>{formatRupiah(grandTotal)}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3">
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
            {loading ? 'Menyimpan...' : 'Simpan Quotation'}
          </button>
        </div>
      </div>
    </div>
  );
}