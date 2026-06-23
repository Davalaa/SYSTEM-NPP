'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { Product, User } from '@/lib/types';

interface LineItem {
  productId: string;
  quantity: number;
  note: string;
}

interface Props {
  onSubmit: () => void;
  onCancel: () => void;
}

const emptyLine = (): LineItem => ({ productId: '', quantity: 1, note: '' });

export default function PRForm({ onSubmit, onCancel }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [form, setForm] = useState({ requestedById: '', note: '' });
  const [items, setItems] = useState<LineItem[]>([emptyLine()]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/products'), api.get('/users')]).then(
      ([pRes, uRes]) => {
        setProducts(pRes.data);
        setUsers(uRes.data.filter((u: User) => u.status === 'ACTIVE'));
      },
    );
  }, []);

  const setItem = (
    index: number,
    field: keyof LineItem,
    value: string | number,
  ) => {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addLine = () => setItems((prev) => [...prev, emptyLine()]);

  const removeLine = (index: number) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setError('');

    if (items.some((i) => !i.productId)) {
      return setError('Semua baris harus dipilih produknya');
    }

    if (items.some((i) => i.quantity <= 0)) {
      return setError('Jumlah harus lebih dari 0');
    }

    setLoading(true);

    try {
      await api.post('/purchase-requests', {
        requestedById: form.requestedById || undefined,
        note: form.note || undefined,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          note: i.note || undefined,
        })),
      });

      onSubmit();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 py-8">
      <div className="mx-4 w-full max-w-3xl rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-6 text-lg font-semibold text-gray-900">
          Buat Purchase Request
        </h3>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-6 grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Diminta Oleh
            </label>
            <select
              value={form.requestedById}
              onChange={(e) =>
                setForm((p) => ({ ...p, requestedById: e.target.value }))
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih User (opsional) --</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} — {u.role.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Catatan
            </label>
            <input
              type="text"
              value={form.note}
              onChange={(e) =>
                setForm((p) => ({ ...p, note: e.target.value }))
              }
              placeholder="Catatan purchase request (opsional)"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Line items */}
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-700">
              Item yang Diminta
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
                  <th className="w-72 px-3 py-2 text-left">Produk</th>
                  <th className="w-24 px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-left">Catatan Item</th>
                  <th className="w-8 px-3 py-2"></th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {items.map((item, index) => (
                  <tr key={index}>
                    <td className="px-3 py-2">
                      <select
                        value={item.productId}
                        onChange={(e) =>
                          setItem(index, 'productId', e.target.value)
                        }
                        className="w-full rounded border border-gray-300 px-2 py-1 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="">-- Pilih Produk --</option>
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
                        type="text"
                        value={item.note}
                        onChange={(e) =>
                          setItem(index, 'note', e.target.value)
                        }
                        placeholder="Keterangan (opsional)"
                        className="w-full rounded border border-gray-300 px-2 py-1 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                      />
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
                ))}
              </tbody>
            </table>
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
            {loading ? 'Menyimpan...' : 'Simpan PR'}
          </button>
        </div>
      </div>
    </div>
  );
}