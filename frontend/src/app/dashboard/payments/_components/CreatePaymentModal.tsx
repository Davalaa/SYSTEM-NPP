'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import CurrencyInput from '@/components/CurrencyInput';
import type { Invoice, PaymentMethod } from '@/lib/types';

interface Props {
  invoice: Invoice;
  onDone: () => void;
  onCancel: () => void;
}

const methods: { value: PaymentMethod; label: string }[] = [
  { value: 'BANK_TRANSFER', label: 'Transfer Bank' },
  { value: 'CASH', label: 'Tunai' },
  { value: 'GIRO', label: 'Giro' },
  { value: 'OTHER', label: 'Lainnya' },
];

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function CreatePaymentModal({ invoice, onDone, onCancel }: Props) {
  const alreadyPaid = (invoice.payments ?? []).reduce(
    (sum, p) => sum + Number(p.amount),
    0,
  );
  const outstanding = Number(invoice.grandTotal) - alreadyPaid;

  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [amount, setAmount] = useState(String(outstanding));
  const [cashBankAccountId, setCashBankAccountId] = useState('');
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Potongan PPh 22/23 dari customer (mis. proyek pemerintah) — opsional.
  // Kalau dicentang, selisihnya masuk Pajak Dimuka, bukan dianggap piutang
  // belum lunas, jadi invoice tetap bisa LUNAS walau kas yang masuk lebih
  // sedikit dari total tagihan.
  const [hasPphWithheld, setHasPphWithheld] = useState(false);
  const [pphWithheldType, setPphWithheldType] = useState<'PPH_22' | 'PPH_23'>('PPH_23');
  const [pphWithheldAmount, setPphWithheldAmount] = useState('0');

  const pphAmountNumber = hasPphWithheld ? Number(pphWithheldAmount) || 0 : 0;
  const maxAmount = Math.max(0, outstanding - pphAmountNumber);

  useEffect(() => {
    api.get('/accounting/coa')
      .then((res) => {
        const banks = res.data.filter((acc: any) => acc.isActive && acc.isPostable && (acc.code.startsWith('121') || acc.code.startsWith('122')));
        setBankAccounts(banks);
        if (banks.length > 0) setCashBankAccountId(banks[0].id);
      })
      .catch(console.error);
  }, []);

  const handleSubmit = async () => {
    setError('');

    const amountNumber = Number(amount);
    const totalSettled = amountNumber + pphAmountNumber;

    if (hasPphWithheld && pphAmountNumber <= 0) {
      setError('Jumlah potongan PPh harus lebih besar dari 0');
      return;
    }
    if (!totalSettled || totalSettled <= 0) {
      setError('Jumlah pembayaran harus lebih besar dari 0');
      return;
    }
    if (totalSettled > outstanding) {
      setError(
        `Jumlah pembayaran + potongan pajak melebihi sisa tagihan (${formatRupiah(outstanding)})`,
      );
      return;
    }

    setLoading(true);
    try {
      await api.post(`/payments/from-invoice/${invoice.id}`, {
        amount: amountNumber,
        method,
        cashBankAccountId: cashBankAccountId || undefined,
        paymentDate,
        note: note || undefined,
        pphWithheldType: hasPphWithheld ? pphWithheldType : undefined,
        pphWithheldAmount: hasPphWithheld ? pphAmountNumber : undefined,
      });
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-1 text-lg font-semibold text-gray-900">Catat Payment</h3>
        <p className="mb-4 text-xs text-gray-400">Invoice: {invoice.invoiceNo}</p>

        <div className="mb-4 rounded-lg bg-gray-50 p-3 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>Customer</span>
            <span className="font-medium text-gray-900">{invoice.customer.name}</span>
          </div>
          <div className="mt-2 flex justify-between text-gray-600">
            <span>Total Invoice</span>
            <span className="font-medium text-gray-900">{formatRupiah(invoice.grandTotal)}</span>
          </div>
          {alreadyPaid > 0 && (
            <div className="mt-1 flex justify-between text-gray-600">
              <span>Sudah Dibayar</span>
              <span className="font-medium text-gray-900">{formatRupiah(alreadyPaid)}</span>
            </div>
          )}
          <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-semibold text-gray-900">
            <span>Sisa Tagihan</span>
            <span className="text-green-700">{formatRupiah(outstanding)}</span>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Jumlah Pembayaran (Kas Masuk)
            </label>
            <CurrencyInput
              value={amount}
              onChange={(v) => setAmount(v)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
            <p className="mt-1 text-xs text-gray-400">
              Boleh diisi sebagian (cicilan), maksimal {formatRupiah(maxAmount)}
              {hasPphWithheld && ' (sisa tagihan dikurangi potongan PPh di bawah)'}
            </p>
          </div>

          <div className="rounded-lg border border-gray-200 p-3">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                checked={hasPphWithheld}
                onChange={(e) => {
                  setHasPphWithheld(e.target.checked);
                  if (!e.target.checked) setPphWithheldAmount('0');
                }}
              />
              Ada potongan PPh 22/23 dari customer (mis. proyek pemerintah)
            </label>

            {hasPphWithheld && (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Jenis PPh
                  </label>
                  <select
                    value={pphWithheldType}
                    onChange={(e) => setPphWithheldType(e.target.value as 'PPH_22' | 'PPH_23')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="PPH_22">PPh Pasal 22</option>
                    <option value="PPH_23">PPh Pasal 23</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Jumlah Dipotong
                  </label>
                  <CurrencyInput
                    value={pphWithheldAmount}
                    onChange={(v) => setPphWithheldAmount(v)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-gray-500">
                    Masuk ke Pajak Dimuka PPh {pphWithheldType === 'PPH_22' ? '22' : '23'} —
                    invoice tetap bisa lunas walau kas yang masuk lebih sedikit dari total tagihan.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Metode Pembayaran
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              {methods.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Masuk Ke Bank/Kas (Akuntansi)
            </label>
            <select
              value={cashBankAccountId}
              onChange={(e) => setCashBankAccountId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">(Otomatis sesuai channel)</option>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>{b.code} - {b.name}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-gray-500">
              Memastikan jurnal uang masuk sinkron dengan akun riil.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Tanggal Pembayaran
            </label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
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
              placeholder="Catatan pembayaran (opsional)"
              rows={2}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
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
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? 'Memproses...' : 'Catat Payment'}
          </button>
        </div>
      </div>
    </div>
  );
}