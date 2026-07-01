'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { Quotation, QuotationStatus, User } from '@/lib/types';
import SearchableSelect from '@/components/SearchableSelect';

interface Props {
  quotation: Quotation;
  onDone: () => void;
  onCancel: () => void;
}

const actionConfig: Partial<Record<QuotationStatus, {
  actions: { value: string; label: string; endpoint: string; method: 'post' | 'patch' }[]
}>> = {
  DRAFT: {
    actions: [
      {
        value: 'submit',
        label: 'Ajukan Approval',
        endpoint: 'submit-approval',
        method: 'post',
      },
    ],
  },
  WAITING_APPROVAL: {
    actions: [
      {
        value: 'approve',
        label: '✓ Setujui Quotation',
        endpoint: 'approve',
        method: 'post',
      },
      {
        value: 'reject',
        label: '✕ Tolak Quotation',
        endpoint: 'reject',
        method: 'post',
      },
    ],
  },
};

export default function UpdateStatusModal({ quotation, onDone, onCancel }: Props) {
  const config = actionConfig[quotation.status];
  const actions = config?.actions ?? [];
  const [selected, setSelected] = useState(actions[0]?.value ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [users, setUsers] = useState<User[]>([]);
  const [requestedById, setRequestedById] = useState('');

  // Daftar user cuma dibutuhkan kalau action yang tersedia mencakup 'submit'
  // (dropdown "Diminta Oleh" hanya tampil untuk submit-approval).
  const needsRequester = actions.some((a) => a.value === 'submit');

  useEffect(() => {
    if (!needsRequester) return;

    api.get('/users').then((res) => {
      setUsers(res.data.filter((u: User) => u.status === 'ACTIVE'));
    });
  }, [needsRequester]);

  const userOptions = users.map((u) => ({
    value: u.id,
    label: `${u.name} — ${u.role.name}`,
  }));

  if (actions.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
          <p className="text-sm text-gray-600">Tidak ada aksi yang tersedia untuk status ini.</p>
          <div className="mt-4 flex justify-end">
            <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">
              Tutup
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async () => {
    const action = actions.find((a) => a.value === selected);
    if (!action) return;

    // requestedById cuma wajib & cuma dikirim untuk action 'submit'.
    // approve/reject ambil approver dari user yang login (@CurrentUser di backend),
    // bukan dari dropdown ini.
    if (action.value === 'submit' && !requestedById) {
      setError('Diminta Oleh wajib dipilih');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const body = action.value === 'submit' ? { requestedById } : {};
      await api.post(`/quotations/${quotation.id}/${action.endpoint}`, body);
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-1 text-lg font-semibold text-gray-900">Aksi Quotation</h3>
        <p className="mb-4 text-xs text-gray-400">{quotation.quotationNo}</p>
        {quotation.createdBy && (
        <p className="mb-1 text-xs text-gray-400">
            Dibuat oleh: <span className="font-medium text-gray-600">{quotation.createdBy.name}</span>
        </p>
        )}
        {quotation.approvedBy && (
            <p className="mb-4 text-xs text-gray-400">
            Disetujui oleh: <span className="font-medium text-gray-600">{quotation.approvedBy.name}</span>
            {quotation.approvedAt && ` pada ${new Date(quotation.approvedAt).toLocaleDateString('id-ID')}`}
        </p>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <div className="space-y-2">
          {actions.map((action) => (
            <label
              key={action.value}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${
                selected === action.value
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                value={action.value}
                checked={selected === action.value}
                onChange={() => setSelected(action.value)}
                className="accent-blue-600"
              />
              <span className="text-sm font-medium text-gray-800">{action.label}</span>
            </label>
          ))}
        </div>

        {selected === 'submit' && (
          <div className="mt-4">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Diminta Oleh*
            </label>
            <SearchableSelect
              value={requestedById}
              onChange={setRequestedById}
              placeholder="-- Pilih User --"
              options={userOptions}
            />
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">
            Batal
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Memproses...' : 'Konfirmasi'}
          </button>
        </div>
      </div>
    </div>
  );
}