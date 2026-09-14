'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import CurrencyInput from '@/components/CurrencyInput';

interface ManualExpense {
  id: string;
  date: string;
  description: string;
  accountCode: string;
  accountName: string;
  cashBankAccountId?: string | null;
  cashBankAccount?: { code: string; name: string } | null;
  amount: number;
  note?: string;
  createdBy?: { id: string; name: string };
  createdAt: string;
}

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
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

// Akun beban yang lazim untuk pengeluaran manual (prefix 61xx, 62xx, 80xx)
const EXPENSE_CODE_PREFIXES = ['61', '62', '80'];

// Akun non-beban yang boleh dipilih di Pengeluaran karena tetap merupakan
// arus kas keluar riil, bukan beban P&L: Deviden (mengurangi ekuitas), PPN
// Keluaran (pelunasan setoran pajak ke kas negara), Bank Transit (langkah 1
// dari pemindahan dana antar bank — lihat Pemasukan Manual untuk langkah 2),
// akun piutang/uang muka/pajak-biaya dibayar dimuka, Akumulasi Penyusutan,
// dan Utang Supplier/Uang Muka Pelanggan (Kewajiban — dikonfirmasi user
// 2026-07-21 khusus di Pengeluaran, BUKAN di Pemasukan) atas permintaan
// finance — tetap perlu dipilih manual di sini untuk transaksi yang bukan
// lewat Invoice/Vendor Bill otomatis (mis. bayar uang muka ke vendor
// sebelum PO terbentuk). Whitelist per kode spesifik, bukan buka seluruh
// prefix, supaya akun sistem lain (mis. Laba Belum Dibagi) tidak ikut bisa
// dipilih manual.
//
// Catatan: "Pembayaran Dimuka" (14000000) sengaja TIDAK dimasukkan — itu
// akun header (bukan tempat jurnal langsung), makanya yang dipakai adalah
// 2 akun anaknya (Uang Muka Pembelian, Uang Muka Umum).
const EXTRA_ALLOWED_CODES = [
  '32020000', // Deviden
  '22060000', // Utang PPN (hasil settlement kurang bayar, dilunasi dari sini)
  '22061000', // PPN Masukan (jaga-jaga transaksi luar sistem, mis. tagihan vendor manual)
  '22062000', // PPN Keluaran
  '12209000', // Bank Transit
  '12210000', // Bank Garansi
  '16040000', // Pajak Dimuka - PPN Masukan
  '13020000', // Piutang Pegawai
  '13010000', // Piutang Pelanggan
  '13030000', // Piutang Hasil Investasi
  '13090000', // Piutang Lainnya
  '14010000', // Uang Muka Pembelian
  '14010200', // Uang Muka Umum
  '16010000', // Pajak Dimuka - PPh Pasal 22
  '16020000', // Pajak Dimuka - PPh Pasal 23
  '16030000', // Pajak Dimuka - PPh Pasal 25
  '17010000', // Sewa Dibayar Dimuka
  '17020000', // Asuransi Dibayar Dimuka
  '17090000', // Biaya Dimuka Lainnya
  '18201000', // Akm. Penys. - Gedung
  '18202000', // Akm. Penys. - Kendaraan
  '18203000', // Akm. Penys. - Peralatan Kantor
  '18204000', // Akm. Penys. - Perabot Kantor
  '21010000', // Utang Supplier
  '21020000', // Uang Muka Pelanggan
  // Utang Pajak PPh/PBB — dihitung manual di luar sistem (bukan otomatis
  // dari Payroll/Vendor Bill/Invoice), jadi belum ada tahap akrual di sini.
  // Saldo akun-akun ini bisa MINUS terus karena tidak pernah di-Kredit
  // duluan — beda dari PPN Keluaran yang jalan dari 0 (dikonfirmasi user
  // 2026-07-24, disengaja: yang penting ada histori bayarnya).
  '22010000', // Utang PPh Pasal 21
  '22020000', // Utang PPh Pasal 23
  '22030000', // Utang PPh Pasal 4(2)
  '22040000', // Utang PPh Pasal 25
  '22050000', // Utang PPh Pasal 29
  '22070000', // Utang PBB
];

export default function ManualExpensesPage() {
  const [expenses, setExpenses]   = useState<ManualExpense[]>([]);
  const [accounts, setAccounts]   = useState<CoaAccount[]>([]);
  const [loading, setLoading]     = useState(true);
  const [showForm, setShowForm]   = useState(false);
  const [form, setForm]           = useState({
    date: new Date().toISOString().split('T')[0],
    description: '',
    accountCode: '62209000',
    accountName: 'By. Administrasi Lainnya',
    cashBankAccountId: '',
    amount: '',
    note: '',
  });
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError]         = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ManualExpense | null>(null);
  const [acSearch, setAcSearch]   = useState('');

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/manual-expenses'); setExpenses(r.data); }
    finally { setLoading(false); }
  }, []);

  const fetchAccounts = useCallback(async () => {
    try {
      const r = await api.get('/accounting/coa');
      setAccounts(r.data);
    } catch {
      // fallback: empty
    }
  }, []);

  useEffect(() => { fetchExpenses(); fetchAccounts(); }, [fetchExpenses, fetchAccounts]);

  // Filter COA for expense-type accounts AND must NOT be a header account
  const expenseAccounts = accounts.filter(a =>
    (!a.isHeader) && (
      EXPENSE_CODE_PREFIXES.some(p => a.code.startsWith(p)) ||
      a.type === 'EXPENSE' ||
      EXTRA_ALLOWED_CODES.includes(a.code)
    )
  );
  const filteredAccounts = acSearch
    ? expenseAccounts.filter(a =>
        a.code.includes(acSearch) || a.name.toLowerCase().includes(acSearch.toLowerCase())
      )
    : expenseAccounts;

  // Akun kas/bank aktif — tempat uang beneran keluar
  const bankAccounts = accounts.filter(a =>
    a.isActive && a.isPostable && (a.code.startsWith('121') || a.code.startsWith('122'))
  );
  const selectedBank = bankAccounts.find(b => b.id === form.cashBankAccountId);

  const handleSelectAccount = (acc: CoaAccount) => {
    setForm(p => ({ ...p, accountCode: acc.code, accountName: acc.name }));
    setAcSearch('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFormLoading(true);
    try {
      await api.post('/manual-expenses', {
        date: form.date,
        description: form.description,
        accountCode: form.accountCode,
        accountName: form.accountName,
        cashBankAccountId: form.cashBankAccountId || undefined,
        amount: Number(form.amount),
        note: form.note,
      });
      setShowForm(false);
      setForm({ date: new Date().toISOString().split('T')[0], description: '', accountCode: '62209000', accountName: 'By. Administrasi Lainnya', cashBankAccountId: '', amount: '', note: '' });
      fetchExpenses();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal menyimpan pengeluaran');
    } finally { setFormLoading(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/manual-expenses/${deleteTarget.id}`);
    setDeleteTarget(null);
    fetchExpenses();
  };

  const totalAmount = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div>
      <div className="border-b bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-gray-900">Pengeluaran Manual</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Catat beban operasional, gaji, dan pengeluaran lainnya. Jurnal otomatis (Dr Akun Beban / Kr Bank) dibuat saat pencatatan.
        </p>
      </div>

      <div className="p-6 space-y-5">
        {/* Summary */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Total Pengeluaran</p>
            <p className="mt-1 text-lg font-bold text-gray-800">{fmt(totalAmount)}</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Jumlah Transaksi</p>
            <p className="mt-1 text-lg font-bold text-gray-800">{expenses.length}</p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Catat Pengeluaran
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-gray-400">Memuat...</div>
        ) : expenses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center text-sm text-gray-400">
            Belum ada pengeluaran yang dicatat
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left">Tanggal</th>
                  <th className="px-4 py-3 text-left">Deskripsi</th>
                  <th className="px-4 py-3 text-left">Akun Beban (COA)</th>
                  <th className="px-4 py-3 text-left">Bank/Kas</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3 text-left">Catatan</th>
                  <th className="px-4 py-3 text-left">Dicatat Oleh</th>
                  <th className="px-4 py-3 text-left">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {expenses.map((e) => (
                  <tr key={e.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                      {new Date(e.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">{e.description}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">{e.accountCode}</span>
                        <span className="text-gray-600 text-xs">{e.accountName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{e.cashBankAccount?.name ?? 'Bank BNI'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{fmt(Number(e.amount))}</td>
                    <td className="px-4 py-3 text-gray-500 max-w-[160px] truncate">{e.note || '-'}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{e.createdBy?.name || '-'}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setDeleteTarget(e)}
                        className="rounded px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50"
                      >
                        Hapus
                      </button>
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
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="border-b px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Catat Pengeluaran</h2>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal *</label>
                <input type="date" required value={form.date}
                  onChange={(e) => setForm(p => ({ ...p, date: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>

              {/* Account Picker */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Akun Beban (COA) *</label>
                <div className="border border-gray-300 rounded-lg overflow-hidden">
                  {/* Selected account display */}
                  <div className="flex items-center gap-2 px-3 py-2 bg-indigo-50 border-b border-gray-200">
                    <span className="font-mono text-xs text-indigo-600 font-bold">{form.accountCode}</span>
                    <span className="text-sm text-gray-700">{form.accountName}</span>
                  </div>
                  {/* Search in list */}
                  <input
                    type="text"
                    placeholder="Cari kode atau nama akun beban..."
                    value={acSearch}
                    onChange={e => setAcSearch(e.target.value)}
                    className="w-full px-3 py-2 text-sm border-b border-gray-200 focus:outline-none"
                  />
                  <div className="max-h-40 overflow-y-auto">
                    {filteredAccounts.slice(0, 30).map(acc => (
                      <button
                        key={acc.code}
                        type="button"
                        onClick={() => handleSelectAccount(acc)}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-blue-50 flex items-center gap-3 ${form.accountCode === acc.code ? 'bg-blue-100' : ''}`}
                      >
                        <span className="font-mono text-xs text-indigo-600 w-24 shrink-0">{acc.code}</span>
                        <span className="text-gray-700 truncate">{acc.name}</span>
                      </button>
                    ))}
                    {filteredAccounts.length === 0 && (
                      <p className="px-3 py-3 text-xs text-gray-400 text-center">Akun tidak ditemukan</p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi *</label>
                <input type="text" required value={form.description}
                  onChange={(e) => setForm(p => ({ ...p, description: e.target.value }))}
                  placeholder="Contoh: Biaya listrik kantor Januari 2025"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nominal (Rp) *</label>
                <CurrencyInput required value={form.amount}
                  onChange={(v) => setForm(p => ({ ...p, amount: v }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Keluar Dari Bank/Kas</label>
                <select
                  value={form.cashBankAccountId}
                  onChange={(e) => setForm(p => ({ ...p, cashBankAccountId: e.target.value }))}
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

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Catatan</label>
                <input type="text" value={form.note}
                  onChange={(e) => setForm(p => ({ ...p, note: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-xs text-blue-700">
                💡 Jurnal otomatis: <strong>Dr {form.accountCode} ({form.accountName})</strong> / <strong>Kr {selectedBank ? `${selectedBank.code} (${selectedBank.name})` : 'Bank BNI (12201000)'}</strong>
              </div>

              {error && <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-600">{error}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">Batal</button>
                <button type="submit" disabled={formLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                  {formLoading ? 'Menyimpan...' : 'Simpan & Buat Jurnal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-semibold text-gray-900">Hapus Pengeluaran?</h3>
            <p className="mt-2 text-sm text-gray-600">{deleteTarget.description} — {fmt(Number(deleteTarget.amount))}</p>
            <p className="mt-1 text-xs text-orange-600">Catatan: jurnal yang sudah dibuat tidak akan terhapus otomatis.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setDeleteTarget(null)} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">Batal</button>
              <button onClick={handleDelete} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
