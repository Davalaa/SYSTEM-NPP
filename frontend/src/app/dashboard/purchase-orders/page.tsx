'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import POTable from './_components/POTable';
import POFormModal from './_components/POFormModal';
import POReceivingProgressModal from './_components/POReceivingProgressModal';
import api from '@/lib/api';
import type { PurchaseOrder } from '@/lib/types';
import CreateVendorBillModal from '../vendor-bills/_components/CreateVendorBillModal';
import ExportButtons from '@/components/ExportButtons';

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [monitorTarget, setMonitorTarget] = useState<PurchaseOrder | null>(null);
  const [cancelTarget, setCancelTarget] = useState<PurchaseOrder | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [orderTarget, setOrderTarget] = useState<PurchaseOrder | null>(null);
  const [orderLoading, setOrderLoading] = useState(false);
  const [vendorBillTarget, setVendorBillTarget] = useState<PurchaseOrder | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/purchase-orders');
      setOrders(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleMarkOrdered = async (po: PurchaseOrder) => {
    setOrderTarget(po);
    setOrderLoading(true);
    try {
      await api.post(`/purchase-orders/${po.id}/order`, {});
      fetchOrders();
    } finally {
      setOrderLoading(false);
      setOrderTarget(null);
    }
  };

  const handleCancelConfirm = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      await api.post(`/purchase-orders/${cancelTarget.id}/cancel`, {});
      setCancelTarget(null);
      fetchOrders();
    } finally {
      setCancelLoading(false);
    }
  };

  const draftCount = orders.filter((o) => o.status === 'DRAFT').length;
  const orderedCount = orders.filter((o) => o.status === 'ORDERED').length;
  const partiallyReceivedCount = orders.filter(
    (o) => o.status === 'PARTIALLY_RECEIVED',
  ).length;
  const receivedCount = orders.filter((o) => o.status === 'RECEIVED').length;

  return (
    <div>
      <Header title="Purchase Order" />
      <div className="p-6">
        <div className="mb-6 grid grid-cols-5 gap-4">
          {[
            { label: 'Total PO', value: orders.length, color: 'text-gray-900' },
            { label: 'Draft', value: draftCount, color: 'text-gray-600' },
            { label: 'Dipesan', value: orderedCount, color: 'text-blue-600' },
            { label: 'Diterima Sebagian', value: partiallyReceivedCount, color: 'text-yellow-600' },
            { label: 'Diterima', value: receivedCount, color: 'text-green-600' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="mb-4 flex items-center justify-between gap-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
          <span>💡 Buat purchase order langsung ke vendor.</span>
          <div className="flex shrink-0 items-center gap-2">
            <ExportButtons baseUrl="/purchase-orders" filename="daftar-purchase-order" />
            <button
              onClick={() => setShowForm(true)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              + Buat PO Langsung
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <POTable
            orders={orders}
            onMarkOrdered={handleMarkOrdered}
            onCancel={setCancelTarget}
            onCreateVendorBill={setVendorBillTarget}
            onMonitor={setMonitorTarget}
          />
        )}
      </div>

        {showForm && (
          <POFormModal
            onDone={() => { setShowForm(false); fetchOrders(); }}
            onCancel={() => setShowForm(false)}
          />
        )}

        {vendorBillTarget && (
          <CreateVendorBillModal
           po={vendorBillTarget}
           onDone={() => { setVendorBillTarget(null); fetchOrders(); }}
           onCancel={() => setVendorBillTarget(null)}
        />
      )}
      {monitorTarget && (
        <POReceivingProgressModal
          po={monitorTarget}
          onClose={() => setMonitorTarget(null)}
        />
      )}

      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Batalkan Purchase Order</h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin membatalkan{' '}
              <span className="font-medium">{cancelTarget.purchaseOrderNo}</span>?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setCancelTarget(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Kembali
              </button>
              <button
                onClick={handleCancelConfirm}
                disabled={cancelLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelLoading ? 'Memproses...' : 'Batalkan PO'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}