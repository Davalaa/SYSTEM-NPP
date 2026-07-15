'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import OotOrderTable from './_components/OotOrderTable';
import OotOrderFormModal from './_components/OotOrderFormModal';
import IncomingOotLetterTable from './_components/IncomingOotLetterTable';
import IncomingOotLetterFormModal from './_components/IncomingOotLetterFormModal';
import api from '@/lib/api';
import type { OotOrder, IncomingOotLetter } from '@/lib/types';

type Tab = 'vendor' | 'customer';

export default function OotOrdersPage() {
  const [tab, setTab] = useState<Tab>('vendor');

  // Surat ke vendor
  const [orders, setOrders] = useState<OotOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OotOrder | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Surat dari customer
  const [letters, setLetters] = useState<IncomingOotLetter[]>([]);
  const [loadingLetters, setLoadingLetters] = useState(true);
  const [showLetterForm, setShowLetterForm] = useState(false);
  const [deleteLetterTarget, setDeleteLetterTarget] = useState<IncomingOotLetter | null>(null);
  const [deleteLetterLoading, setDeleteLetterLoading] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const res = await api.get('/oot-orders');
      setOrders(res.data);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  const fetchLetters = useCallback(async () => {
    setLoadingLetters(true);
    try {
      const res = await api.get('/incoming-oot-letters');
      setLetters(res.data);
    } finally {
      setLoadingLetters(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    fetchLetters();
  }, [fetchOrders, fetchLetters]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/oot-orders/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchOrders();
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDeleteLetterConfirm = async () => {
    if (!deleteLetterTarget) return;
    setDeleteLetterLoading(true);
    try {
      await api.delete(`/incoming-oot-letters/${deleteLetterTarget.id}`);
      setDeleteLetterTarget(null);
      fetchLetters();
    } finally {
      setDeleteLetterLoading(false);
    }
  };

  const tabCls = (t: Tab) =>
    `rounded-lg px-4 py-2 text-sm font-medium ${
      tab === t ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
    }`;

  return (
    <div>
      <Header title="Surat OOT / Prekursor" />
      <div className="p-6">
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-1.5">
          <button onClick={() => setTab('vendor')} className={tabCls('vendor')}>
            Surat Ke Vendor
          </button>
          <button onClick={() => setTab('customer')} className={tabCls('customer')}>
            Surat Dari Customer
          </button>
        </div>

        {tab === 'vendor' ? (
          <>
            <div className="mb-4 flex items-center justify-between gap-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
              <span>
                💡 Surat Pesanan OOT, Prekursor, atau jenis surat regulasi sejenis
                lain yang NPP kirim ke distributor saat membeli.
              </span>
              <button
                onClick={() => setShowForm(true)}
                className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                + Buat Surat
              </button>
            </div>

            {loadingOrders ? (
              <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
            ) : (
              <OotOrderTable
                orders={orders}
                onDelete={setDeleteTarget}
              />
            )}
          </>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between gap-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">
              <span>
                💡 Arsip Surat Pesanan OOT/Prekursor yang DITERIMA dari customer —
                wajib ada sebelum barang dikirim/di-invoice. Barang & qty yang
                dipesan sudah tercatat di Sales Order, surat ini cuma bukti kepatuhan.
              </span>
              <button
                onClick={() => setShowLetterForm(true)}
                className="shrink-0 rounded-lg bg-amber-600 px-4 py-2 text-xs font-medium text-white hover:bg-amber-700"
              >
                + Catat Surat
              </button>
            </div>

            {loadingLetters ? (
              <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
            ) : (
              <IncomingOotLetterTable letters={letters} onDelete={setDeleteLetterTarget} />
            )}
          </>
        )}
      </div>

      {showForm && (
        <OotOrderFormModal
          onDone={() => { setShowForm(false); fetchOrders(); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {showLetterForm && (
        <IncomingOotLetterFormModal
          onDone={() => { setShowLetterForm(false); fetchLetters(); }}
          onCancel={() => setShowLetterForm(false)}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Hapus Surat OOT</h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus{' '}
              <span className="font-medium">{deleteTarget.letterNo}</span>?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Kembali
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleteLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteLoading ? 'Memproses...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteLetterTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Hapus Surat</h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus surat{' '}
              <span className="font-medium">{deleteLetterTarget.letterNo}</span>?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteLetterTarget(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Kembali
              </button>
              <button
                onClick={handleDeleteLetterConfirm}
                disabled={deleteLetterLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteLetterLoading ? 'Memproses...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
