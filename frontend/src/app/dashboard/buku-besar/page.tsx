'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';

interface TrialBalanceRow {
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
  isHeader?: boolean;
  parentId?: string | null;
  totalDebit: number;
  totalCredit: number;
  balance: number;
}

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

const TYPE_LABELS: Record<TrialBalanceRow['type'], string> = {
  ASSET:     'Aset',
  LIABILITY: 'Kewajiban',
  EQUITY:    'Ekuitas',
  REVENUE:   'Pendapatan',
  EXPENSE:   'Beban',
};

const TYPE_COLORS: Record<TrialBalanceRow['type'], string> = {
  ASSET:     'bg-blue-50 text-blue-700',
  LIABILITY: 'bg-red-50 text-red-700',
  EQUITY:    'bg-purple-50 text-purple-700',
  REVENUE:   'bg-green-50 text-green-700',
  EXPENSE:   'bg-orange-50 text-orange-700',
};

export default function BukuBesarPage() {
  const [rows, setRows]       = useState<TrialBalanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom]       = useState('');
  const [to, setTo]           = useState('');
  const [filter, setFilter]   = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showZero, setShowZero] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/accounting/trial-balance', {
        params: {
          ...(from ? { from } : {}),
          ...(to   ? { to }   : {}),
        },
      });
      setRows(res.data);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const displayed = rows.filter(r => {
    if (!showZero && r.totalDebit === 0 && r.totalCredit === 0 && r.balance === 0) return false;
    if (typeFilter && r.type !== typeFilter) return false;
    if (filter) {
      const q = filter.toLowerCase();
      return r.code.includes(q) || r.name.toLowerCase().includes(q);
    }
    return true;
  });

  // Untuk menghitung total di bawah (hanya header top level / isHeader true dan tidak punya parent)
  // Kalau kita jumlah semuanya pasti double count. Kita hanya jumlahkan top-level account.
  const topLevel = displayed.filter(r => !r.parentId);
  const totalDebit  = topLevel.reduce((s, r) => s + r.totalDebit, 0);
  const totalCredit = topLevel.reduce((s, r) => s + r.totalCredit, 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-xl shadow-lg">
            📋
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Buku Besar</h1>
            <p className="text-slate-400 text-sm">Trial Balance — saldo akun dari General Ledger (Jurnal)</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5 mb-6 flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Dari Tanggal</label>
          <input
            type="date"
            value={from}
            onChange={e => setFrom(e.target.value)}
            className="bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Sampai Tanggal</label>
          <input
            type="date"
            value={to}
            onChange={e => setTo(e.target.value)}
            className="bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Tipe Akun</label>
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Semua Tipe</option>
            <option value="ASSET">Aset</option>
            <option value="LIABILITY">Kewajiban</option>
            <option value="EQUITY">Ekuitas</option>
            <option value="REVENUE">Pendapatan</option>
            <option value="EXPENSE">Beban</option>
          </select>
        </div>
        <div className="flex-1 min-w-40">
          <label className="block text-xs text-slate-400 mb-1">Cari Akun</label>
          <input
            type="text"
            placeholder="Kode atau nama akun..."
            value={filter}
            onChange={e => setFilter(e.target.value)}
            className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="showZero"
            checked={showZero}
            onChange={e => setShowZero(e.target.checked)}
            className="rounded"
          />
          <label htmlFor="showZero" className="text-slate-300 text-sm">Tampilkan akun kosong</label>
        </div>
        <button
          onClick={fetchData}
          className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-sm font-medium hover:opacity-90 transition-opacity"
        >
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Total Debit', value: totalDebit,  color: 'from-blue-600 to-blue-700' },
          { label: 'Total Kredit', value: totalCredit, color: 'from-red-600 to-red-700' },
          { label: 'Selisih (Dr–Kr)', value: totalDebit - totalCredit, color: Math.abs(totalDebit - totalCredit) < 1 ? 'from-green-600 to-green-700' : 'from-yellow-600 to-orange-600' },
        ].map(card => (
          <div
            key={card.label}
            className={`bg-gradient-to-br ${card.color} rounded-2xl p-5 shadow-lg`}
          >
            <p className="text-white/70 text-xs font-medium mb-1">{card.label}</p>
            <p className="text-white text-xl font-bold">{fmt(card.value)}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <span className="ml-3 text-slate-400">Memuat data Buku Besar...</span>
          </div>
        ) : displayed.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            <div className="text-5xl mb-4">📭</div>
            <p>Tidak ada data akun yang sesuai filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-white/5">
                  <th className="text-left px-5 py-3 text-slate-400 font-medium">Kode</th>
                  <th className="text-left px-5 py-3 text-slate-400 font-medium">Nama Akun</th>
                  <th className="text-left px-5 py-3 text-slate-400 font-medium">Tipe</th>
                  <th className="text-right px-5 py-3 text-slate-400 font-medium">Total Debit</th>
                  <th className="text-right px-5 py-3 text-slate-400 font-medium">Total Kredit</th>
                  <th className="text-right px-5 py-3 text-slate-400 font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((row, i) => (
                  <tr
                    key={row.code}
                    className={`border-b border-white/5 transition-colors hover:bg-white/5 ${i % 2 === 0 ? '' : 'bg-white/[0.02]'} ${row.isHeader ? 'font-bold' : ''}`}
                  >
                    <td className="px-5 py-3 font-mono text-indigo-300 text-xs">
                      {row.code}
                    </td>
                    <td className={`px-5 py-3 text-white ${row.isHeader ? 'font-bold' : 'font-medium'}`} style={{ paddingLeft: row.parentId ? '2rem' : undefined }}>
                      {row.name}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-xs px-2 py-1 rounded-lg font-medium ${TYPE_COLORS[row.type]}`}>
                        {TYPE_LABELS[row.type]}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right text-slate-300">
                      {row.totalDebit > 0 ? fmt(row.totalDebit) : <span className="text-slate-600">—</span>}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-300">
                      {row.totalCredit > 0 ? fmt(row.totalCredit) : <span className="text-slate-600">—</span>}
                    </td>
                    <td className={`px-5 py-3 text-right font-semibold ${row.balance >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {fmt(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-white/10 border-t-2 border-white/20">
                  <td colSpan={3} className="px-5 py-3 text-white font-bold text-sm">TOTAL</td>
                  <td className="px-5 py-3 text-right font-bold text-blue-300">{fmt(totalDebit)}</td>
                  <td className="px-5 py-3 text-right font-bold text-red-300">{fmt(totalCredit)}</td>
                  <td className={`px-5 py-3 text-right font-bold ${Math.abs(totalDebit - totalCredit) < 1 ? 'text-green-400' : 'text-yellow-400'}`}>
                    {fmt(totalDebit - totalCredit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Footer info */}
      <p className="text-center text-slate-600 text-xs mt-4">
        Menampilkan {displayed.length} dari {rows.length} akun · Saldo dihitung dari semua jurnal yang telah dibuat
      </p>
    </div>
  );
}
