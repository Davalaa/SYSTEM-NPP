'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import VendorBillTable from './_components/VendorBillTable';
import ReceiveVendorInvoiceModal from './_components/ReceiveVendorInvoiceModal';
import CreateVendorPaymentModal from '../vendor-payments/_components/CreateVendorPaymentModal';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { VendorBill } from '@/lib/types';
import JournalModal from '@/components/JournalModal';

export default function VendorBillsPage() {
  const [bills, setBills] = useState<VendorBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [markPaidTarget, setMarkPaidTarget] = useState<VendorBill | null>(null);
  const [cancelTarget, setCancelTarget] = useState<VendorBill | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<VendorBill | null>(null);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [journalRefId, setJournalRefId] = useState<string | null>(null);

  const fetchBills = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/vendor-bills');
      setBills(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  const handleMarkPaid = async () => {
    if (!markPaidTarget) return;
    setActionLoading(true);
    try {
      await api.post(`/vendor-bills/${markPaidTarget.id}/mark-paid`, {});
      setMarkPaidTarget(null);
      fetchBills();
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setActionLoading(true);
    try {
      await api.post(`/vendor-bills/${cancelTarget.id}/cancel`, {});
      setCancelTarget(null);
      fetchBills();
    } finally {
      setActionLoading(false);
    }
  };

  const outstandingOf = (b: VendorBill) => {
    const alreadyPaid = (b.vendorPayments ?? []).reduce(
      (sum, p) => sum + Number(p.amount),
      0,
    );
    return Number(b.grandTotal) - alreadyPaid;
  };

  const unpaidCount = bills.filter(
    (b) => b.status === 'UNPAID' || b.status === 'PARTIAL',
  ).length;
  const totalHutang = bills
    .filter((b) => b.status === 'UNPAID' || b.status === 'PARTIAL')
    .reduce((sum, b) => sum + outstandingOf(b), 0);

  return (
    <div>
      <Header title="Vendor Bills" />
      <div className="p-6">
        <div className="mb-6 grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Total Vendor Bill</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{bills.length}</p>
          </div>
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Belum Dibayar</p>
            <p className="mt-1 text-2xl font-bold text-yellow-600">{unpaidCount}</p>
          </div>
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Total Hutang</p>
            <p className="mt-1 text-xl font-bold text-red-600">
              {totalHutang.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })}
            </p>
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex-1 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
            💡 Saat barang dari vendor sampai di gudang, input <strong>faktur vendor</strong> di sini —
            stok otomatis bertambah sesuai item, ED &amp; batch faktur, dan pembayaran ke vendor
            berdasarkan faktur.
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ExportButtons baseUrl="/vendor-bills" filename="daftar-vendor-bills" />
            <button
              onClick={() => setShowReceiveModal(true)}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Input Faktur Vendor
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <VendorBillTable
            bills={bills}
            onMarkPaid={setMarkPaidTarget}
            onCancel={setCancelTarget}
            onCreatePayment={setPaymentTarget}
            onViewJournal={(bill) => setJournalRefId(bill.id)}
          />
        )}
      </div>

      {showReceiveModal && (
        <ReceiveVendorInvoiceModal
          onDone={() => { setShowReceiveModal(false); fetchBills(); }}
          onCancel={() => setShowReceiveModal(false)}
        />
      )}

      {paymentTarget && (
        <CreateVendorPaymentModal
          bill={paymentTarget}
          onDone={() => { setPaymentTarget(null); fetchBills(); }}
          onCancel={() => setPaymentTarget(null)}
        />
      )}

      {journalRefId && (
        <JournalModal
          refId={journalRefId}
          onClose={() => setJournalRefId(null)}
        />
      )}

      {markPaidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Tandai Vendor Bill Lunas</h3>
            <p className="mt-2 text-sm text-gray-600">
              Tandai <span className="font-medium">{markPaidTarget.vendorBillNo}</span> sebagai sudah dibayar?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setMarkPaidTarget(null)} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">
                Batal
              </button>
              <button onClick={handleMarkPaid} disabled={actionLoading} className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50">
                {actionLoading ? 'Memproses...' : '✓ Tandai Lunas'}
              </button>
            </div>
          </div>
        </div>
      )}

      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Batalkan Vendor Bill</h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin batalkan <span className="font-medium">{cancelTarget.vendorBillNo}</span>?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setCancelTarget(null)} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">
                Kembali
              </button>
              <button onClick={handleCancel} disabled={actionLoading} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
                {actionLoading ? 'Memproses...' : 'Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}