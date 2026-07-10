'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import OotOrderTable from './_components/OotOrderTable';
import OotOrderFormModal from './_components/OotOrderFormModal';
import api from '@/lib/api';
import type { OotOrder } from '@/lib/types';

export default function OotOrdersPage() {
  const [orders, setOrders] = useState<OotOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OotOrder | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/oot-orders');
      setOrders(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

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

  return (
    <div>
      <Header title="Surat OOT / Prekursor" />
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between gap-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
          <span>
            💡 Surat Pesanan OOT, Prekursor, atau jenis surat regulasi sejenis
            lain — dokumen terpisah dari Purchase Order, untuk memesan obat
            khusus ke distributor.
          </span>
          <button
            onClick={() => setShowForm(true)}
            className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            + Buat Surat
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <OotOrderTable orders={orders} onDelete={setDeleteTarget} />
        )}
      </div>

      {showForm && (
        <OotOrderFormModal
          onDone={() => { setShowForm(false); fetchOrders(); }}
          onCancel={() => setShowForm(false)}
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
    </div>
  );
}
