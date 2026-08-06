'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import CurrencyInput from '@/components/CurrencyInput';
import type { Customer, Vendor, OpeningBalanceItemType } from '@/lib/types';

interface Props {
  type: OpeningBalanceItemType;
  onDone: () => void;
  onCancel: () => void;
}

export default function OpeningBalanceItemModal({ type, onDone, onCancel }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [partyId, setPartyId] = useState('');
  const [description, setDescription] = useState('');
  const [originalDate, setOriginalDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (type === 'RECEIVABLE') {
      api.get('/customers').then((res) => setCustomers(res.data));
    } else {
      api.get('/vendors').then((res) => setVendors(res.data));
    }
  }, [type]);

  const isReceivable = type === 'RECEIVABLE';
  const partyLabel = isReceivable ? 'Pelanggan' : 'Vendor';
  const partyOptions = (isReceivable ? customers : vendors).map((p) => ({
    value: p.id,
    label: `${p.code} — ${p.name}`,
  }));

  const handleSubmit = async () => {
    setError('');
    if (!partyId) return setError(`${partyLabel} wajib dipilih`);
    if (!description.trim()) return setError('Deskripsi wajib diisi');
    if (!amount || Number(amount) <= 0) return setError('Nominal harus lebih besar dari 0');

    setLoading(true);
    try {
      await api.post('/opening-balance-items', {
        type,
        customerId: isReceivable ? partyId : undefined,
        vendorId: isReceivable ? undefined : partyId,
        description: description.trim(),
        originalDate,
        amount: Number(amount),
        note: note || undefined,
      });
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          Tambah {isReceivable ? 'Piutang' : 'Hutang'} Awal
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          Untuk {isReceivable ? 'piutang' : 'hutang'} yang masih outstanding dari sistem/pembukuan lama.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              {partyLabel} *
            </label>
            <SearchableSelect
              options={partyOptions}
              value={partyId}
              onChange={setPartyId}
              placeholder={`Pilih ${partyLabel.toLowerCase()}...`}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Deskripsi *
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mis. Faktur lama No. INV-2025-0012"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Tanggal
              </label>
              <input
                type="date"
                title="Tanggal"
                value={originalDate}
                onChange={(e) => setOriginalDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Nominal *
              </label>
              <CurrencyInput
                value={amount}
                onChange={(v) => setAmount(v)}
                placeholder="0"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Catatan
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Opsional"
              className={`${inputCls} resize-none`}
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
