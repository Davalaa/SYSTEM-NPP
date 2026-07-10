'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { downloadPdf } from '@/lib/api';
import type { PurchaseOrder, POReceivingProgress } from '@/lib/types';

interface Props {
  po: PurchaseOrder;
  onClose: () => void;
}

const fmt = (n: number) =>
  n.toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });

const billStatusLabel: Record<string, string> = {
  UNPAID: 'Belum Dibayar',
  PARTIAL: 'Dibayar Sebagian',
  PAID: 'Lunas',
  CANCELLED: 'Dibatalkan',
};

export default function POReceivingProgressModal({ po, onClose }: Props) {
  const [data, setData] = useState<POReceivingProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<POReceivingProgress>(`/purchase-orders/${po.id}/receiving-progress`)
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, [po.id]);

  const handleDownloadBill = async (vendorBillNo: string, id: string) => {
    setDownloadingId(id);
    try {
      await downloadPdf(`/vendor-bills/${id}/pdf`, `${vendorBillNo}.pdf`);
    } catch {
      alert('Gagal mengunduh PDF');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          Monitor Penerimaan — {po.purchaseOrderNo}
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">{po.vendor.name}</p>

        {loading || !data ? (
          <div className="py-12 text-center text-sm text-gray-400">Memuat...</div>
        ) : (
          <>
            <div className="overflow-hidden rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2 text-right">Dipesan</th>
                    <th className="px-3 py-2 text-right">Diterima</th>
                    <th className="px-3 py-2 text-right">Sisa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.items.map((item) => (
                    <tr key={item.purchaseOrderItemId}>
                      <td className="px-3 py-2 text-gray-900">
                        {item.productName}
                        <span className="ml-1 text-xs text-gray-400">({item.unit})</span>
                      </td>
                      <td className="px-3 py-2 text-right text-gray-600">{item.orderedQty}</td>
                      <td className="px-3 py-2 text-right text-green-600">{item.receivedQty}</td>
                      <td className="px-3 py-2 text-right font-medium text-gray-900">
                        {item.remainingQty}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h4 className="mb-2 mt-5 text-sm font-semibold text-gray-700">
              Vendor Bill Terkait
            </h4>
            {data.vendorBills.length === 0 ? (
              <p className="text-sm text-gray-400">Belum ada vendor bill dibuat.</p>
            ) : (
              <div className="overflow-hidden rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2">No. Faktur</th>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Grand Total</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.vendorBills.map((vb) => (
                      <tr key={vb.id}>
                        <td className="px-3 py-2 font-mono text-xs text-gray-800">
                          {vb.vendorBillNo}
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-500">
                          {new Date(vb.billDate).toLocaleDateString('id-ID')}
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-600">
                          {billStatusLabel[vb.status] ?? vb.status}
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-gray-900">
                          {fmt(Number(vb.grandTotal))}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            onClick={() => handleDownloadBill(vb.vendorBillNo, vb.id)}
                            disabled={downloadingId === vb.id}
                            className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                          >
                            {downloadingId === vb.id ? 'Mengunduh...' : '📄 PDF'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
