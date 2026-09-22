'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';

interface Prospect {
  id?: string;
  name: string;
  type: string;
  address?: string;
  city?: string;
  picName?: string;
  phone?: string;
  status?: string;
  notes?: string;
}

interface Props {
  initial?: Prospect | null;
  onSubmit: () => void;
  onCancel: () => void;
}

const TYPES = ['RS', 'DINKES', 'APOTEK', 'KLINIK', 'PUSKESMAS', 'LAINNYA'];
const STATUSES = ['BELUM_DIHUBUNGI', 'SUDAH_DIHUBUNGI', 'DEAL', 'TIDAK_TERTARIK'];
const STATUS_LABEL: Record<string, string> = {
  BELUM_DIHUBUNGI: 'Belum Dihubungi',
  SUDAH_DIHUBUNGI: 'Sudah Dihubungi',
  DEAL: 'Deal',
  TIDAK_TERTARIK: 'Tidak Tertarik',
};

export default function ProspectForm({ initial, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState<Prospect>({
    name: '',
    type: 'RS',
    address: '',
    city: '',
    picName: '',
    phone: '',
    status: 'BELUM_DIHUBUNGI',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initial) setForm({ ...initial });
  }, [initial]);

  const set = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async () => {
    setError('');
    if (!form.name.trim()) return setError('Nama wajib diisi');
    if (!form.type) return setError('Tipe wajib dipilih');
    setLoading(true);
    try {
      if (initial?.id) {
        await api.put(`/prospect-customers/${initial.id}`, form);
      } else {
        await api.post('/prospect-customers', form);
      }
      onSubmit();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">
          {initial ? 'Edit Prospek' : 'Tambah Prospek'}
        </h3>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Nama Institusi*</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="RS Cipto Mangunkusumo"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Tipe*</label>
              <select
                value={form.type}
                onChange={(e) => set('type', e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Status</label>
              <select
                value={form.status}
                onChange={(e) => set('status', e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Kota/Kabupaten</label>
            <input
              type="text"
              value={form.city ?? ''}
              onChange={(e) => set('city', e.target.value)}
              placeholder="Jakarta Pusat"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Alamat</label>
            <input
              type="text"
              value={form.address ?? ''}
              onChange={(e) => set('address', e.target.value)}
              placeholder="Jl. Diponegoro No.71"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Nama PIC</label>
              <input
                type="text"
                value={form.picName ?? ''}
                onChange={(e) => set('picName', e.target.value)}
                placeholder="dr. Budi Santoso"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Nomor Telepon</label>
              <input
                type="text"
                value={form.phone ?? ''}
                onChange={(e) => set('phone', e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Catatan</label>
            <textarea
              value={form.notes ?? ''}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="Catatan tambahan..."
              rows={3}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">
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
