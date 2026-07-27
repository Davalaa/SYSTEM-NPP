'use client';

import { useState, useEffect } from 'react';
import type { Customer } from '@/lib/types';

interface Props {
  initial?: Customer | null;
  onSubmit: (data: Partial<Customer>) => Promise<void>;
  onCancel: () => void;
}

export default function CustomerForm({ initial, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState({
    code: '',
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    province: '',
    creditLimit: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initial) {
      setForm({
        code: initial.code ?? '',
        name: initial.name ?? '',
        email: initial.email ?? '',
        phone: initial.phone ?? '',
        address: initial.address ?? '',
        city: initial.city ?? '',
        province: initial.province ?? '',
        creditLimit: initial.creditLimit ?? 0,
      });
    }
  }, [initial]);

  const set = (field: string, value: string | number) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async () => {
    setError('');
    if (!form.code.trim()) return setError('Kode wajib diisi');
    if (!form.name.trim()) return setError('Nama wajib diisi');
    setLoading(true);
    try {
      await onSubmit(form);
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    { label: 'Kode Customer*', field: 'code', type: 'text', placeholder: 'CUST-001' },
    { label: 'Nama Customer*', field: 'name', type: 'text', placeholder: 'PT Maju Jaya' },
    { label: 'Email (opsional)', field: 'email', type: 'email', placeholder: 'info@majujaya.com' },
    { label: 'No. Telepon (opsional)', field: 'phone', type: 'text', placeholder: '021-12345678' },
    { label: 'Alamat', field: 'address', type: 'text', placeholder: 'Jl. Sudirman No. 1' },
    { label: 'Kota', field: 'city', type: 'text', placeholder: 'Jakarta Selatan' },
    { label: 'Provinsi', field: 'province', type: 'text', placeholder: 'DKI Jakarta' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">
          {initial ? 'Edit Customer' : 'Tambah Customer'}
        </h3>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {fields.map(({ label, field, type, placeholder }) => (
            <div key={field}>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                {label}
              </label>
              <input
                type={type}
                value={(form as any)[field]}
                onChange={(e) => set(field, e.target.value)}
                placeholder={placeholder}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          ))}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Credit Limit (Rp)
            </label>
            <input
              type="number"
              value={form.creditLimit}
              onChange={(e) => set('creditLimit', Number(e.target.value))}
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