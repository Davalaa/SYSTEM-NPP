'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import type { JournalEntry, JournalRefType } from '@/lib/types';

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

const REF_LABELS: Record<JournalRefType, string> = {
  INVOICE:        'Invoice',
  PAYMENT:        'Pembayaran Masuk',
  VENDOR_BILL:    'Tagihan Vendor',
  VENDOR_PAYMENT: 'Pembayaran Vendor',
  PAYROLL:        'Gaji',
  MANUAL_EXPENSE: 'Pengeluaran',
  MANUAL_INCOME:  'Pemasukan',
  MANUAL:         'Penyesuaian Manual',
};

const REF_COLORS: Record<JournalRefType, string> = {
  INVOICE:        'bg-blue-100 text-blue-700',
  PAYMENT:        'bg-green-100 text-green-700',
  VENDOR_BILL:    'bg-orange-100 text-orange-700',
  VENDOR_PAYMENT: 'bg-red-100 text-red-700',
  PAYROLL:        'bg-purple-100 text-purple-700',
  MANUAL_EXPENSE: 'bg-gray-100 text-gray-700',
  MANUAL_INCOME:  'bg-teal-100 text-teal-700',
  MANUAL:         'bg-purple-100 text-purple-700',
};

// Tab "Jurnal Otomatis" = semua refType selain MANUAL (penyesuaian manual
// dari alur Close with Adjustment dipisah ke tab sendiri).
const AUTO_REF_TYPES = Object.keys(REF_LABELS).filter(
  (k) => k !== 'MANUAL',
) as JournalRefType[];

type Tab = 'otomatis' | 'penyesuaian';

export default function AccountingJournalsPage() {
  const [tab, setTab] = useState<Tab>('otomatis');
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const fetchJournals = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'penyesuaian') {
        const res = await api.get('/accounting/journals', {
          params: { refType: 'MANUAL' },
        });
        setJournals(res.data);
      } else {
        const res = await api.get('/accounting/journals', {
          params: filterType ? { refType: filterType } : {},
        });
        setJournals(
          filterType
            ? res.data
            : res.data.filter((j: JournalEntry) => j.refType !== 'MANUAL'),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [tab, filterType]);

  useEffect(() => { fetchJournals(); }, [fetchJournals]);

  const totalDebit  = journals.reduce((s, j) => s + j.lines.reduce((ls, l) => ls + Number(l.amount), 0), 0);

  return (
    <div>
      <div className="border-b bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-gray-900">Buku Besar & Jurnal</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Jurnal dibuat otomatis setiap kali transaksi terjadi, atau manual lewat penyesuaian selisih
        </p>
      </div>

      <div className="border-b bg-white px-6">
        <div className="flex gap-6">
          {(
            [
              { key: 'otomatis' as Tab, label: 'Jurnal Otomatis' },
              { key: 'penyesuaian' as Tab, label: 'Jurnal Penyesuaian' },
            ]
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setTab(t.key);
                setFilterType('');
              }}
              className={`border-b-2 px-1 py-3 text-sm font-medium transition-colors ${
                tab === t.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 space-y-4">
        {/* Filter + Stats */}
        <div className="flex flex-wrap items-center gap-3">
          {tab === 'otomatis' && (
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="">Semua Transaksi</option>
              {AUTO_REF_TYPES.map((k) => (
                <option key={k} value={k}>{REF_LABELS[k]}</option>
              ))}
            </select>
          )}

          <div className="text-sm text-gray-500">
            <span className="font-medium text-gray-800">{journals.length}</span> jurnal
            {' · '}
            Total: <span className="font-medium text-gray-800">{fmt(totalDebit)}</span>
          </div>
        </div>

        {/* Info box */}
        {tab === 'otomatis' ? (
          <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
            💡 Jurnal dibuat otomatis saat: Invoice dibuat, Pembayaran diterima, Tagihan vendor masuk, Bayar vendor, Bayar gaji, Catat pemasukan/pengeluaran.
          </div>
        ) : (
          <div className="rounded-lg bg-purple-50 border border-purple-200 px-4 py-3 text-sm text-purple-700">
            💡 Jurnal penyesuaian dibuat saat invoice ditutup lewat &quot;Tutup dengan Penyesuaian&quot; — mencatat selisih kecil (kurang/lebih bayar) sebagai Selisih Pembayaran.
          </div>
        )}

        {/* Journal list */}
        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat jurnal...</div>
        ) : journals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
            <p className="text-sm text-gray-400">
              {tab === 'penyesuaian'
                ? 'Belum ada jurnal penyesuaian.'
                : 'Belum ada jurnal. Lakukan transaksi untuk membuat jurnal otomatis.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {journals.map((j) => (
              <div key={j.id} className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm">
                {/* Journal header */}
                <button
                  onClick={() => setExpanded(expanded === j.id ? null : j.id)}
                  className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-gray-50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${REF_COLORS[j.refType]}`}>
                        {REF_LABELS[j.refType]}
                      </span>
                      <span className="font-medium text-gray-900 truncate">{j.description}</span>
                    </div>
                    <div className="mt-1 flex gap-3 text-xs text-gray-400">
                      <span>{new Date(j.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                      {j.createdBy && <span>oleh {j.createdBy.name}</span>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-gray-900">
                      {fmt(j.lines.reduce((s, l) => s + Number(l.amount), 0))}
                    </p>
                    <p className="text-xs text-gray-400">{j.lines.length} baris</p>
                  </div>
                  <span className="text-gray-300 ml-2">{expanded === j.id ? '▲' : '▼'}</span>
                </button>

                {/* Journal lines */}
                {expanded === j.id && (
                  <div className="border-t bg-gray-50/50 px-5 py-3">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-gray-500 border-b border-gray-200">
                          <th className="py-1.5 text-left font-medium">Akun Debit</th>
                          <th className="py-1.5 text-left font-medium">Akun Kredit</th>
                          <th className="py-1.5 text-right font-medium">Jumlah</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {j.lines.map((line) => (
                          <tr key={line.id}>
                            <td className="py-2">
                              <span className="font-medium text-gray-900">{line.debitAccount.name}</span>
                              <span className="ml-1 text-gray-400">({line.debitAccount.code})</span>
                            </td>
                            <td className="py-2">
                              <span className="font-medium text-gray-900">{line.creditAccount.name}</span>
                              <span className="ml-1 text-gray-400">({line.creditAccount.code})</span>
                            </td>
                            <td className="py-2 text-right font-semibold text-gray-900">
                              {fmt(Number(line.amount))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
