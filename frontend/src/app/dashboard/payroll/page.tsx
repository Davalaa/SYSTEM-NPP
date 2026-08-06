'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import type { Payroll } from '@/lib/types';
import CurrencyInput from '@/components/CurrencyInput';

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

interface CoaAccount {
  id: string;
  code: string;
  name: string;
  isPostable: boolean;
  isActive: boolean;
}

export default function PayrollPage() {
  const [payrolls, setPayrolls] = useState<Payroll[]>([]);
  const [bankAccounts, setBankAccounts] = useState<CoaAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [payTarget, setPayTarget] = useState<Payroll | null>(null);
  const [payBankId, setPayBankId] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [form, setForm] = useState({
    employeeName: '', position: '', amount: '', payDate: '', period: '', note: '',
  });
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState('');

  const fetch = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/payroll'); setPayrolls(r.data); }
    finally { setLoading(false); }
  }, []);

  const fetchBankAccounts = useCallback(async () => {
    try {
      const r = await api.get('/accounting/coa');
      setBankAccounts(
        r.data.filter((a: CoaAccount) => a.isActive && a.isPostable && (a as any).code?.startsWith('12')),
      );
    } catch {
      // fallback: empty
    }
  }, []);

  useEffect(() => { fetch(); fetchBankAccounts(); }, [fetch, fetchBankAccounts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFormLoading(true);
    try {
      await api.post('/payroll', { ...form, amount: Number(form.amount) });
      setShowForm(false);
      setForm({ employeeName: '', position: '', amount: '', payDate: '', period: '', note: '' });
      fetch();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal menyimpan data gaji');
    } finally { setFormLoading(false); }
  };

  const openPayModal = (p: Payroll) => {
    setPayTarget(p);
    setPayBankId(bankAccounts[0]?.id ?? '');
  };

  const confirmPay = async () => {
    if (!payTarget) return;
    setPayLoading(true);
    try {
      await api.patch(`/payroll/${payTarget.id}/pay`, {
        cashBankAccountId: payBankId || undefined,
      });
      setPayTarget(null);
      fetch();
    } finally {
      setPayLoading(false);
    }
  };

  const totalPaid  = payrolls.filter(p => p.status === 'PAID').reduce((s, p) => s + Number(p.amount), 0);
  const totalDraft = payrolls.filter(p => p.status === 'DRAFT').reduce((s, p) => s + Number(p.amount), 0);

  return (
    <div>
      <div className="border-b bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-gray-900">Manajemen Gaji (Payroll)</h1>
        <p className="text-sm text-gray-500 mt-0.5">Jurnal akuntansi otomatis dibuat saat gaji dibayar</p>
      </div>

      <div className="p-6 space-y-5">
        {/* Summary */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Total Dibayar</p>
            <p className="mt-1 text-xl font-bold text-green-600">{fmt(totalPaid)}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Belum Dibayar</p>
            <p className="mt-1 text-xl font-bold text-orange-500">{fmt(totalDraft)}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm col-span-2 sm:col-span-1">
            <p className="text-xs text-gray-500">Total Karyawan</p>
            <p className="mt-1 text-xl font-bold text-gray-800">{payrolls.length} record</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end">
          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Tambah Data Gaji
          </button>
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-12 text-center text-sm text-gray-400">Memuat...</div>
        ) : payrolls.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center text-sm text-gray-400">
            Belum ada data gaji
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left">Karyawan</th>
                  <th className="px-4 py-3 text-left">Jabatan</th>
                  <th className="px-4 py-3 text-left">Periode</th>
                  <th className="px-4 py-3 text-left">Tanggal Bayar</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-left">Bank/Kas</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {payrolls.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{p.employeeName}</td>
                    <td className="px-4 py-3 text-gray-500">{p.position || '-'}</td>
                    <td className="px-4 py-3 text-gray-600">{p.period}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {new Date(p.payDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{fmt(Number(p.amount))}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {p.status === 'PAID' ? (p.cashBankAccount?.name ?? 'Bank BNI') : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        p.status === 'PAID' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
                      }`}>
                        {p.status === 'PAID' ? 'Sudah Dibayar' : 'Belum Dibayar'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {p.status === 'DRAFT' && (
                        <button
                          onClick={() => openPayModal(p)}
                          className="rounded px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50"
                        >
                          💸 Bayar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Tambah Data Gaji</h2>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {[
                { label: 'Nama Karyawan *', key: 'employeeName', type: 'text', required: true },
                { label: 'Jabatan', key: 'position', type: 'text', required: false },
                { label: 'Nominal Gaji (Rp) *', key: 'amount', type: 'number', required: true },
                { label: 'Periode *', key: 'period', type: 'text', required: true, placeholder: 'Contoh: Juli 2025' },
                { label: 'Tanggal Bayar *', key: 'payDate', type: 'date', required: true },
                { label: 'Catatan', key: 'note', type: 'text', required: false },
              ].map((f) => (
                <div key={f.key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{f.label}</label>
                  {f.key === 'amount' ? (
                    <CurrencyInput
                      required={f.required}
                      placeholder={f.placeholder}
                      value={(form as any)[f.key]}
                      onChange={(v) => setForm((prev) => ({ ...prev, [f.key]: v }))}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  ) : (
                    <input
                      type={f.type}
                      required={f.required}
                      placeholder={f.placeholder}
                      value={(form as any)[f.key]}
                      onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  )}
                </div>
              ))}

              {error && <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-600">{error}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">Batal</button>
                <button type="submit" disabled={formLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                  {formLoading ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Confirmation Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-semibold text-gray-900">Bayar Gaji</h3>
            <p className="mt-1 text-sm text-gray-600">
              {payTarget.employeeName} — {fmt(Number(payTarget.amount))}
            </p>

            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Keluar Dari Bank/Kas
              </label>
              <select
                value={payBankId}
                onChange={(e) => setPayBankId(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="">(Default Bank BNI)</option>
                {bankAccounts.map((b) => (
                  <option key={b.id} value={b.id}>{b.code} - {b.name}</option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-gray-500">
                Pilih bank/kas yang uangnya benar-benar keluar, supaya saldo per bank di sistem akurat.
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setPayTarget(null)}
                className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>
              <button
                onClick={confirmPay}
                disabled={payLoading}
                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
              >
                {payLoading ? 'Memproses...' : '💸 Bayar Sekarang'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
