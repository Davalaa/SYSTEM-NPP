'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import InvoiceTable from './_components/InvoiceTable';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { Invoice } from '@/lib/types';
import CreatePaymentModal from '../payments/_components/CreatePaymentModal';
import JournalModal from '@/components/JournalModal';
import { getUser, canAccessModule } from '@/lib/auth';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [markPaidTarget, setMarkPaidTarget] = useState<Invoice | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Invoice | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null);
  const [journalRefId, setJournalRefId] = useState<string | null>(null);
  const [closeAdjustmentTarget, setCloseAdjustmentTarget] =
    useState<Invoice | null>(null);
  const [adjustmentNote, setAdjustmentNote] = useState('');
  const [adjustmentError, setAdjustmentError] = useState('');
  const [isGovProject, setIsGovProject] = useState(false);
  const [pphArticle, setPphArticle] = useState<'PPH22' | 'PPH23' | 'PPH4A2'>('PPH22');
  const [ppnWithheldAmount, setPpnWithheldAmount] = useState('');
  const [pphWithheldAmount, setPphWithheldAmount] = useState('');
  const [buktiPungutNo, setBuktiPungutNo] = useState('');
  const [buktiPotongNo, setBuktiPotongNo] = useState('');

  const currentUser = getUser();
  const canCloseWithAdjustment = canAccessModule(
    currentUser,
    'closeWithAdjustment',
  );

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/invoices');
      setInvoices(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleMarkPaid = async () => {
    if (!markPaidTarget) return;

    setActionLoading(true);
    try {
      await api.post(`/invoices/${markPaidTarget.id}/mark-paid`, {});
      setMarkPaidTarget(null);
      fetchInvoices();
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;

    setActionLoading(true);
    try {
      await api.post(`/invoices/${cancelTarget.id}/cancel`, {});
      setCancelTarget(null);
      fetchInvoices();
    } finally {
      setActionLoading(false);
    }
  };

  const resetCloseAdjustmentForm = () => {
    setCloseAdjustmentTarget(null);
    setAdjustmentNote('');
    setAdjustmentError('');
    setIsGovProject(false);
    setPphArticle('PPH22');
    setPpnWithheldAmount('');
    setPphWithheldAmount('');
    setBuktiPungutNo('');
    setBuktiPotongNo('');
  };

  const handleCloseWithAdjustment = async () => {
    if (!closeAdjustmentTarget) return;
    if (!adjustmentNote.trim()) {
      setAdjustmentError('Catatan alasan penyesuaian wajib diisi');
      return;
    }
    if (isGovProject && (!ppnWithheldAmount || !pphWithheldAmount)) {
      setAdjustmentError('PPN dipungut dan PPh dipotong wajib diisi');
      return;
    }

    setActionLoading(true);
    setAdjustmentError('');
    try {
      await api.patch(
        `/invoices/${closeAdjustmentTarget.id}/close-with-adjustment`,
        {
          adjustmentNote,
          ...(isGovProject
            ? {
                pphArticle,
                ppnWithheldAmount: Number(ppnWithheldAmount),
                pphWithheldAmount: Number(pphWithheldAmount),
                buktiPungutNo: buktiPungutNo || undefined,
                buktiPotongNo: buktiPotongNo || undefined,
              }
            : {}),
        },
      );
      resetCloseAdjustmentForm();
      fetchInvoices();
    } catch (err: any) {
      setAdjustmentError(
        err.response?.data?.message ?? 'Gagal menutup invoice',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const outstandingOf = (i: Invoice) => {
    const alreadyPaid = (i.payments ?? []).reduce(
      (sum, p) => sum + Number(p.amount),
      0,
    );
    return Number(i.grandTotal) - alreadyPaid;
  };

  const unpaidCount = invoices.filter(
    (i) => i.status === 'UNPAID' || i.status === 'PARTIAL',
  ).length;
  const paidCount = invoices.filter((i) => i.status === 'PAID').length;

  const overdueCount = invoices.filter(
    (i) =>
      (i.status === 'UNPAID' || i.status === 'PARTIAL') &&
      i.dueDate &&
      new Date(i.dueDate) < new Date(),
  ).length;

  const totalUnpaid = invoices
    .filter((i) => i.status === 'UNPAID' || i.status === 'PARTIAL')
    .reduce((sum, i) => sum + outstandingOf(i), 0);

  return (
    <div>
      <Header title="Invoice" />

      <div className="p-6">
        {/* Ringkasan */}
        <div className="mb-6 grid grid-cols-4 gap-4">
          {[
            {
              label: 'Total Invoice',
              value: invoices.length,
              color: 'text-gray-900',
            },
            {
              label: 'Belum Lunas',
              value: unpaidCount,
              color: 'text-yellow-600',
            },
            {
              label: 'Jatuh Tempo',
              value: overdueCount,
              color: 'text-red-600',
            },
            {
              label: 'Sudah Lunas',
              value: paidCount,
              color: 'text-green-600',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold ${stat.color}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Total piutang */}
        {totalUnpaid > 0 && (
          <div className="mb-4 flex items-center justify-between rounded-xl bg-yellow-50 px-5 py-4">
            <div>
              <p className="text-xs text-yellow-600">
                Total Piutang Belum Lunas
              </p>
              <p className="mt-0.5 text-xl font-bold text-yellow-800">
                {totalUnpaid.toLocaleString('id-ID', {
                  style: 'currency',
                  currency: 'IDR',
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>

            {overdueCount > 0 && (
              <div className="rounded-lg bg-red-100 px-3 py-2 text-center">
                <p className="text-xs text-red-600">Lewat Jatuh Tempo</p>
                <p className="text-lg font-bold text-red-700">
                  {overdueCount}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mb-4 flex justify-end">
          <ExportButtons baseUrl="/invoices" filename="daftar-invoice" />
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <InvoiceTable
            invoices={invoices}
            onMarkPaid={setMarkPaidTarget}
            onCancel={setCancelTarget}
            onCreatePayment={setPaymentTarget}
            onRefresh={fetchInvoices}
            onViewJournal={(inv) => setJournalRefId(inv.id)}
            onCloseWithAdjustment={setCloseAdjustmentTarget}
            canCloseWithAdjustment={canCloseWithAdjustment}
          />
        )}
      </div>

      {/* Modal Tandai Lunas */}
      {markPaidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              Tandai Invoice Lunas
            </h3>

            <p className="mt-2 text-sm text-gray-600">
              Invoice{' '}
              <span className="font-medium">{markPaidTarget.invoiceNo}</span>{' '}
              dari customer{' '}
              <span className="font-medium">
                {markPaidTarget.customer.name}
              </span>{' '}
              akan ditandai sebagai{' '}
              <span className="font-semibold text-green-600">LUNAS</span>.
            </p>

            <p className="mt-1 text-sm font-semibold text-gray-800">
              {Number(markPaidTarget.grandTotal).toLocaleString('id-ID', {
                style: 'currency',
                currency: 'IDR',
                maximumFractionDigits: 0,
              })}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setMarkPaidTarget(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>

              <button
                onClick={handleMarkPaid}
                disabled={actionLoading}
                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
              >
                {actionLoading ? 'Memproses...' : '✓ Tandai Lunas'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Batalkan Invoice */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              Batalkan Invoice
            </h3>

            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin membatalkan invoice{' '}
              <span className="font-medium">{cancelTarget.invoiceNo}</span>?
              Invoice yang sudah PAID tidak bisa dibatalkan.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setCancelTarget(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Kembali
              </button>

              <button
                onClick={handleCancel}
                disabled={actionLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? 'Memproses...' : 'Batalkan Invoice'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tutup Invoice dengan Penyesuaian */}
      {closeAdjustmentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              Tutup Invoice dengan Penyesuaian
            </h3>

            <p className="mt-2 text-sm text-gray-600">
              Invoice{' '}
              <span className="font-medium">
                {closeAdjustmentTarget.invoiceNo}
              </span>{' '}
              dari customer{' '}
              <span className="font-medium">
                {closeAdjustmentTarget.customer.name}
              </span>{' '}
              akan ditutup dengan mencatat sisa tagihan sebagai selisih
              pembayaran (bukan piutang aktif lagi).
            </p>

            <label className="mt-4 block text-xs font-medium text-gray-600">
              Catatan / Alasan Penyesuaian *
            </label>
            <textarea
              value={adjustmentNote}
              onChange={(e) => setAdjustmentNote(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
              placeholder="Mis. selisih dipotong biaya admin transfer bank"
            />

            <label className="mt-4 flex items-center gap-2 text-xs font-medium text-gray-600">
              <input
                type="checkbox"
                checked={isGovProject}
                onChange={(e) => setIsGovProject(e.target.checked)}
              />
              Proyek Pemerintah (PPN dipungut & PPh dipotong bendahara)
            </label>

            {isGovProject && (
              <div className="mt-3 space-y-3 rounded-lg bg-gray-50 p-3">
                <p className="text-xs text-gray-500">
                  Sisa tagihan:{' '}
                  <span className="font-semibold text-gray-700">
                    {outstandingOf(closeAdjustmentTarget).toLocaleString(
                      'id-ID',
                      { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 },
                    )}
                  </span>{' '}
                  — PPN dipungut + PPh dipotong harus pas sama dengan ini.
                </p>

                <div>
                  <label className="block text-xs font-medium text-gray-600">
                    Pasal PPh
                  </label>
                  <select
                    value={pphArticle}
                    onChange={(e) => setPphArticle(e.target.value as any)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
                  >
                    <option value="PPH22">PPh Pasal 22 (barang, tidak final)</option>
                    <option value="PPH23">PPh Pasal 23 (jasa, tidak final)</option>
                    <option value="PPH4A2">PPh Pasal 4(2) (final)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600">
                      PPN Dipungut
                    </label>
                    <input
                      type="number"
                      value={ppnWithheldAmount}
                      onChange={(e) => setPpnWithheldAmount(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600">
                      PPh Dipotong
                    </label>
                    <input
                      type="number"
                      value={pphWithheldAmount}
                      onChange={(e) => setPphWithheldAmount(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600">
                      No. Bukti Pungut PPN
                    </label>
                    <input
                      type="text"
                      value={buktiPungutNo}
                      onChange={(e) => setBuktiPungutNo(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600">
                      No. Bukti Potong PPh
                    </label>
                    <input
                      type="text"
                      value={buktiPotongNo}
                      onChange={(e) => setBuktiPotongNo(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {adjustmentError && (
              <p className="mt-2 text-xs text-red-600">{adjustmentError}</p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={resetCloseAdjustmentForm}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>

              <button
                onClick={handleCloseWithAdjustment}
                disabled={actionLoading}
                className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
              >
                {actionLoading ? 'Memproses...' : 'Tutup Invoice'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Catat Payment */}
      {paymentTarget && (
        <CreatePaymentModal
          invoice={paymentTarget}
          onCancel={() => setPaymentTarget(null)}
          onDone={() => {
            setPaymentTarget(null);
            fetchInvoices();
          }}
        />
      )}

      {journalRefId && (
        <JournalModal
          refId={journalRefId}
          onClose={() => setJournalRefId(null)}
        />
      )}

    </div>
  );
}