'use client';

import { useState } from 'react';
import api from '@/lib/api';
import CurrencyInput from '@/components/CurrencyInput';
import type { OpeningBalanceItem } from '@/lib/types';

interface Props {
  item: OpeningBalanceItem;
  onDone: () => void;
  onCancel: () => void;
}

const fmt = (n: number) =>
  n.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

export default function SettlementModal({ item, onDone, onCancel }: Props) {
  const isReceivable = item.type === 'RECEIVABLE';
  const partyName = isReceivable ? item.customer?.name : item.vendor?.name;

  const [amount, setAmount] = useState(String(item.remaining));
  const [settlementDate, setSettlementDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    const value = Number(amount);
    if (!value || value <= 0) return setError('Jumlah harus lebih besar dari 0');
    if (value > item.remaining) return setError(`Jumlah melebihi sisa (sisa: ${fmt(item.remaining)})`);

    setLoading(true);
    try {
      await api.post(`/opening-balance-items/${item.id}/settlements`, {
        amount: value,
        settlementDate,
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
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          Catat {isReceivable ? 'Pelunasan' : 'Pembayaran'}
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          {partyName ?? '-'} — {item.description}
          <br />
          Sisa saat ini: <strong>{fmt(item.remaining)}</strong>
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Jumlah *
            </label>
            <CurrencyInput
              value={amount}
              onChange={(v) => setAmount(v)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Tanggal
            </label>
            <input
              type="date"
              title="Tanggal"
              value={settlementDate}
              onChange={(e) => setSettlementDate(e.target.value)}
              className={inputCls}
            />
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
