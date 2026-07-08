'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import SOTable from './_components/SOTable';
import ConfirmSOModal from './_components/ConfirmSOModal';
import CreateInvoiceModal from './_components/CreateInvoiceModal';
import SOFormModal from './_components/SOFormModal';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { SalesOrder } from '@/lib/types';

export default function SalesOrdersPage() {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmTarget, setConfirmTarget] = useState<SalesOrder | null>(null);
  const [cancelTarget, setCancelTarget] = useState<SalesOrder | null>(null);
  const [invoiceTarget, setInvoiceTarget] = useState<SalesOrder | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editTarget, setEditTarget] = useState<SalesOrder | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelNote, setCancelNote] = useState('');

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/sales-orders');
      setOrders(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleCancelConfirm = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      await api.post(`/sales-orders/${cancelTarget.id}/cancel`, {
        note: cancelNote || undefined,
      });
      setCancelTarget(null);
      setCancelNote('');
      fetchOrders();
    } finally {
      setCancelLoading(false);
    }
  };

  const draftCount = orders.filter((o) => o.status === 'DRAFT').length;
  const confirmedCount = orders.filter((o) => o.status === 'CONFIRMED').length;

  return (
    <div>
      <Header title="Sales Order" />
      <div className="p-6">

        {/* Ringkasan */}
        <div className="mb-6 grid grid-cols-3 gap-4">
          {[
            { label: 'Total SO', value: orders.length, color: 'text-gray-900' },
            { label: 'Draft', value: draftCount, color: 'text-gray-600' },
            { label: 'Dikonfirmasi', value: confirmedCount, color: 'text-green-600' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Info cara bikin SO */}
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex-1 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
            💡 Catat <strong>form order dari rumah sakit</strong> dengan tombol di samping (isinya boleh
            beda dari SPH). Stok berkurang saat invoice terbit, bukan saat konfirmasi SO.
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ExportButtons baseUrl="/sales-orders" filename="daftar-sales-order" />
            <button
              onClick={() => setShowCreateForm(true)}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Catat Order RS
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <SOTable
            orders={orders}
            onConfirm={setConfirmTarget}
            onCancel={setCancelTarget}
            onCreateInvoice={setInvoiceTarget}
            onEdit={setEditTarget}
          />
        )}
      </div>

      {(showCreateForm || editTarget) && (
        <SOFormModal
          order={editTarget}
          onDone={() => { setShowCreateForm(false); setEditTarget(null); fetchOrders(); }}
          onCancel={() => { setShowCreateForm(false); setEditTarget(null); }}
        />
      )}

      {/* Modal Konfirmasi SO */}
      {confirmTarget && (
        <ConfirmSOModal
          order={confirmTarget}
          onDone={() => { setConfirmTarget(null); fetchOrders(); }}
          onCancel={() => setConfirmTarget(null)}
        />
      )}

      {invoiceTarget && (
        <CreateInvoiceModal
          order={invoiceTarget}
          onDone={() => { setInvoiceTarget(null); fetchOrders(); }}
          onCancel={() => setInvoiceTarget(null)}
        />
      )}

      {/* Modal Batalkan SO */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Batalkan Sales Order</h3>
            <p className="mt-1 text-sm text-gray-600">
              SO: <span className="font-medium">{cancelTarget.salesOrderNo}</span>
            </p>
            <div className="mt-3">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Alasan pembatalan
              </label>
              <textarea
                value={cancelNote}
                onChange={(e) => setCancelNote(e.target.value)}
                placeholder="Alasan pembatalan (opsional)"
                rows={2}
                className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-400 focus:outline-none"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => { setCancelTarget(null); setCancelNote(''); }}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Kembali
              </button>
              <button
                onClick={handleCancelConfirm}
                disabled={cancelLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelLoading ? 'Memproses...' : 'Batalkan SO'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}