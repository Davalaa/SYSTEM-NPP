'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import type { JournalEntry, JournalRefType, LedgerResult } from '@/lib/types';

interface CoaAccount {
  id: string;
  code: string;
  name: string;
  type: string;
  isHeader: boolean;
  isPostable: boolean;
  isActive: boolean;
}

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

const REF_LABELS: Record<JournalRefType, string> = {
  INVOICE:         'Invoice',
  PAYMENT:         'Pembayaran Masuk',
  VENDOR_BILL:     'Tagihan Vendor',
  VENDOR_PAYMENT:  'Pembayaran Vendor',
  PAYROLL:         'Gaji',
  MANUAL_EXPENSE:  'Pengeluaran',
  MANUAL_INCOME:   'Pemasukan',
  MANUAL:          'Penyesuaian Manual',
  OPENING_BALANCE: 'Saldo Awal',
  FIXED_ASSET:     'Aset Tetap',
};

const REF_COLORS: Record<JournalRefType, string> = {
  INVOICE:         'bg-blue-100 text-blue-700',
  PAYMENT:         'bg-green-100 text-green-700',
  VENDOR_BILL:     'bg-orange-100 text-orange-700',
  VENDOR_PAYMENT:  'bg-red-100 text-red-700',
  PAYROLL:         'bg-purple-100 text-purple-700',
  MANUAL_EXPENSE:  'bg-gray-100 text-gray-700',
  MANUAL_INCOME:   'bg-teal-100 text-teal-700',
  MANUAL:          'bg-purple-100 text-purple-700',
  OPENING_BALANCE: 'bg-yellow-100 text-yellow-700',
  FIXED_ASSET:     'bg-indigo-100 text-indigo-700',
};

// Tab "Jurnal Otomatis" = semua refType selain MANUAL (penyesuaian manual
// dari alur Close with Adjustment dipisah ke tab sendiri).
const AUTO_REF_TYPES = Object.keys(REF_LABELS).filter(
  (k) => k !== 'MANUAL',
) as JournalRefType[];

type MainTab = 'jurnal' | 'buku-besar';
type SubTab = 'otomatis' | 'penyesuaian';

// Judul baris jurnal yang enak dibaca: pakai nama vendor/customer + nomor
// dokumen asli kalau ada (hasil resolusi refId di backend), fallback ke
// description mentah untuk refType yang deskripsinya sudah manusiawi sejak
// awal (Pengeluaran, Pemasukan, Gaji, Saldo Awal, Aset Tetap).
function journalTitle(j: JournalEntry): string {
  if (j.ref?.documentNo) {
    return j.ref.counterparty
      ? `${REF_LABELS[j.refType]} ${j.ref.documentNo} — ${j.ref.counterparty}`
      : `${REF_LABELS[j.refType]} ${j.ref.documentNo}`;
  }
  // Tanpa nomor dokumen (mis. Pengeluaran/Pemasukan manual) — tetap
  // tunjukkan akun COA tujuannya kalau ada, supaya "kemana" langsung
  // kelihatan tanpa perlu expand.
  if (j.ref?.counterparty) {
    return `${cleanDescription(j.description)} — ${j.ref.counterparty}`;
  }
  return cleanDescription(j.description);
}

// Deskripsi lama (dibuat sebelum refId di-resolve ke nomor dokumen asli)
// sering menempelkan UUID internal, mis. "... - Vendor Bill #6d4c2abf-0fda-
// 4f6a-a97e-...". UUID itu sekarang sudah tergantikan oleh nomor dokumen
// asli di tempat lain, jadi dibuang saja dari teks supaya tidak berantakan.
const UUID_SUFFIX = /\s*#[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
function cleanDescription(text: string | null): string {
  if (!text) return '-';
  return text.replace(UUID_SUFFIX, '').trim();
}

const inputCls =
  'rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

// Kode akun sebagai badge (bukan teks kecil dalam kurung) — sama persis
// gaya yang sudah dipakai di halaman Pengeluaran/Pemasukan Manual, supaya
// kode akun konsisten kelihatan jelas di seluruh bagian Akuntansi.
function AccountTag({ code, name }: { code: string; name: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">{code}</span>
      <span className="text-gray-700">{name}</span>
    </span>
  );
}

export default function AccountingJournalsPage() {
  const [mainTab, setMainTab] = useState<MainTab>('jurnal');

  // ─── Tab Jurnal ────────────────────────────────────────────────
  const [subTab, setSubTab] = useState<SubTab>('otomatis');
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [loadingJournals, setLoadingJournals] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const fetchJournals = useCallback(async () => {
    setLoadingJournals(true);
    try {
      const params: Record<string, string> = {};
      if (dateFrom) params.from = dateFrom;
      if (dateTo) params.to = dateTo;
      if (search) params.search = search;

      if (subTab === 'penyesuaian') {
        params.refType = 'MANUAL';
        const res = await api.get('/accounting/journals', { params });
        setJournals(res.data);
      } else {
        if (filterType) params.refType = filterType;
        const res = await api.get('/accounting/journals', { params });
        setJournals(
          filterType
            ? res.data
            : res.data.filter((j: JournalEntry) => j.refType !== 'MANUAL'),
        );
      }
    } finally {
      setLoadingJournals(false);
    }
  }, [subTab, filterType, dateFrom, dateTo, search]);

  useEffect(() => {
    if (mainTab === 'jurnal') fetchJournals();
  }, [mainTab, fetchJournals]);

  const totalAmount = journals.reduce(
    (s, j) => s + j.lines.reduce((ls, l) => ls + Number(l.amount), 0),
    0,
  );

  // ─── Tab Buku Besar ────────────────────────────────────────────
  const [accounts, setAccounts] = useState<CoaAccount[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [acSearch, setAcSearch] = useState('');
  const [selectedAccount, setSelectedAccount] = useState('');
  const [ledgerFrom, setLedgerFrom] = useState('');
  const [ledgerTo, setLedgerTo] = useState('');
  const [ledger, setLedger] = useState<LedgerResult | null>(null);
  const [loadingLedger, setLoadingLedger] = useState(false);

  const fetchAccounts = useCallback(async () => {
    const res = await api.get('/accounting/coa');
    setAccounts(res.data.filter((a: CoaAccount) => a.isPostable));
    setAccountsLoaded(true);
  }, []);

  useEffect(() => {
    if (mainTab === 'buku-besar' && !accountsLoaded) fetchAccounts();
  }, [mainTab, accountsLoaded, fetchAccounts]);

  const fetchLedger = useCallback(async () => {
    if (!selectedAccount) {
      setLedger(null);
      return;
    }
    setLoadingLedger(true);
    try {
      const params: Record<string, string> = { accountCode: selectedAccount };
      if (ledgerFrom) params.from = ledgerFrom;
      if (ledgerTo) params.to = ledgerTo;
      const res = await api.get('/accounting/ledger', { params });
      setLedger(res.data);
    } finally {
      setLoadingLedger(false);
    }
  }, [selectedAccount, ledgerFrom, ledgerTo]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  const filteredAccounts = acSearch
    ? accounts.filter(
        (a) =>
          a.code.includes(acSearch) ||
          a.name.toLowerCase().includes(acSearch.toLowerCase()),
      )
    : accounts;

  return (
    <div>
      <div className="border-b bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-gray-900">Buku Besar &amp; Jurnal</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Jurnal: daftar transaksi kronologis. Buku Besar: mutasi &amp; saldo berjalan per akun.
        </p>
      </div>

      <div className="border-b bg-white px-6">
        <div className="flex gap-6">
          {(
            [
              { key: 'jurnal' as MainTab, label: 'Jurnal' },
              { key: 'buku-besar' as MainTab, label: 'Buku Besar' },
            ]
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setMainTab(t.key)}
              className={`border-b-2 px-1 py-3 text-sm font-medium transition-colors ${
                mainTab === t.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {mainTab === 'jurnal' ? (
        <div className="p-6 space-y-4">
          {/* Sub-tab */}
          <div className="flex gap-2">
            {(
              [
                { key: 'otomatis' as SubTab, label: 'Jurnal Otomatis' },
                { key: 'penyesuaian' as SubTab, label: 'Jurnal Penyesuaian' },
              ]
            ).map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  setSubTab(t.key);
                  setFilterType('');
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  subTab === t.key
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-end gap-3">
            {subTab === 'otomatis' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">Jenis Transaksi</label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Semua Transaksi</option>
                  {AUTO_REF_TYPES.map((k) => (
                    <option key={k} value={k}>{REF_LABELS[k]}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">Dari Tanggal</label>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">Sampai Tanggal</label>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={inputCls} />
            </div>
            <div className="min-w-[220px] flex-1">
              <label className="mb-1 block text-xs font-medium text-gray-500">Cari Vendor / Customer</label>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ketik nama vendor, customer, atau no. dokumen..."
                className={`${inputCls} w-full`}
              />
            </div>
            {(dateFrom || dateTo || search || filterType) && (
              <button
                onClick={() => { setDateFrom(''); setDateTo(''); setSearch(''); setFilterType(''); }}
                className="rounded-lg px-3 py-2 text-xs font-medium text-gray-500 hover:bg-gray-100"
              >
                Reset Filter
              </button>
            )}
          </div>

          <div className="text-sm text-gray-500">
            <span className="font-medium text-gray-800">{journals.length}</span> jurnal
            {' · '}
            Total: <span className="font-medium text-gray-800">{fmt(totalAmount)}</span>
          </div>

          {/* Info box */}
          {subTab === 'otomatis' ? (
            <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
              💡 Jurnal dibuat otomatis saat: Invoice dibuat, Pembayaran diterima, Tagihan vendor masuk, Bayar vendor, Bayar gaji, Catat pemasukan/pengeluaran, Saldo Awal, Aset Tetap.
            </div>
          ) : (
            <div className="rounded-lg bg-purple-50 border border-purple-200 px-4 py-3 text-sm text-purple-700">
              💡 Jurnal penyesuaian dibuat saat invoice ditutup lewat &quot;Tutup dengan Penyesuaian&quot; — mencatat selisih kecil (kurang/lebih bayar) sebagai Selisih Pembayaran.
            </div>
          )}

          {/* Journal list */}
          {loadingJournals ? (
            <div className="py-16 text-center text-sm text-gray-400">Memuat jurnal...</div>
          ) : journals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
              <p className="text-sm text-gray-400">
                {search || dateFrom || dateTo
                  ? 'Tidak ada jurnal yang cocok dengan filter.'
                  : subTab === 'penyesuaian'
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
                        <span className="font-medium text-gray-900 truncate">{journalTitle(j)}</span>
                      </div>
                      <div className="mt-1 flex gap-3 text-xs text-gray-400">
                        <span>{fmtDate(j.date)}</span>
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
                            <th className="py-1.5 text-left font-medium">Keterangan</th>
                            <th className="py-1.5 text-right font-medium">Jumlah</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {j.lines.map((line) => (
                            <tr key={line.id}>
                              <td className="py-2 align-top">
                                <AccountTag code={line.debitAccount.code} name={line.debitAccount.name} />
                              </td>
                              <td className="py-2 align-top">
                                <AccountTag code={line.creditAccount.code} name={line.creditAccount.name} />
                              </td>
                              <td className="py-2 align-top text-gray-500">
                                {cleanDescription(line.description)}
                              </td>
                              <td className="py-2 text-right font-semibold text-gray-900 align-top">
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
      ) : (
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[280px]">
              <label className="mb-1 block text-xs font-medium text-gray-500">Pilih Akun</label>
              <input
                type="text"
                value={acSearch}
                onChange={(e) => setAcSearch(e.target.value)}
                placeholder="Cari kode/nama akun..."
                className={`${inputCls} w-full mb-1`}
              />
              <select
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                className={`${inputCls} w-full`}
              >
                <option value="">— Pilih akun —</option>
                {filteredAccounts.map((a) => (
                  <option key={a.code} value={a.code}>{a.code} — {a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">Dari Tanggal</label>
              <input type="date" value={ledgerFrom} onChange={(e) => setLedgerFrom(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">Sampai Tanggal</label>
              <input type="date" value={ledgerTo} onChange={(e) => setLedgerTo(e.target.value)} className={inputCls} />
            </div>
          </div>

          {!selectedAccount ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
              <p className="text-sm text-gray-400">Pilih akun untuk melihat mutasi &amp; saldo berjalan.</p>
            </div>
          ) : loadingLedger ? (
            <div className="py-16 text-center text-sm text-gray-400">Memuat buku besar...</div>
          ) : ledger ? (
            <div className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
                <div>
                  <span className="font-mono text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">{ledger.account.code}</span>
                  <p className="mt-1 font-semibold text-gray-900">{ledger.account.name}</p>
                </div>
                <div className="flex gap-6 text-sm">
                  <div className="text-right">
                    <p className="text-xs text-gray-400">Saldo Awal</p>
                    <p className="font-medium text-gray-700">{fmt(ledger.openingBalance)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400">Saldo Akhir</p>
                    <p className="font-semibold text-gray-900">{fmt(ledger.closingBalance)}</p>
                  </div>
                </div>
              </div>

              {ledger.rows.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-gray-400">
                  Belum ada mutasi untuk akun ini pada rentang tanggal yang dipilih.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                      <tr>
                        <th className="px-4 py-2">Tanggal</th>
                        <th className="px-4 py-2">Keterangan</th>
                        <th className="px-4 py-2">Vendor / Customer</th>
                        <th className="px-4 py-2">Lawan Akun</th>
                        <th className="px-4 py-2 text-right">Debit</th>
                        <th className="px-4 py-2 text-right">Kredit</th>
                        <th className="px-4 py-2 text-right">Saldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {ledger.rows.map((r, idx) => (
                        <tr key={`${r.journalEntryId}-${idx}`} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-xs text-gray-500 whitespace-nowrap">{fmtDate(r.date)}</td>
                          <td className="px-4 py-2 text-gray-700">
                            <div>{r.documentNo ?? cleanDescription(r.description)}</div>
                            {r.lineDescription && (
                              <div className="text-xs text-gray-400">{cleanDescription(r.lineDescription)}</div>
                            )}
                          </td>
                          <td className="px-4 py-2 text-gray-600">{r.counterparty ?? '-'}</td>
                          <td className="px-4 py-2">
                            <AccountTag code={r.counterpartAccount.code} name={r.counterpartAccount.name} />
                          </td>
                          <td className="px-4 py-2 text-right font-medium text-gray-900">
                            {r.side === 'DEBIT' ? fmt(r.amount) : ''}
                          </td>
                          <td className="px-4 py-2 text-right font-medium text-gray-900">
                            {r.side === 'CREDIT' ? fmt(r.amount) : ''}
                          </td>
                          <td className="px-4 py-2 text-right font-semibold text-gray-900 whitespace-nowrap">
                            {fmt(r.runningBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
