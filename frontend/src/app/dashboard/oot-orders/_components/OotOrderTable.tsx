'use client';

import { useState } from 'react';
import type { OotOrder } from '@/lib/types';
import { downloadPdf } from '@/lib/api';

interface Props {
  orders: OotOrder[];
  onDelete: (order: OotOrder) => void;
}

export default function OotOrderTable({ orders, onDelete }: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (order: OotOrder) => {
    setDownloadingId(order.id);
    try {
      await downloadPdf(
        `/oot-orders/${order.id}/pdf`,
        `${order.letterNo.replace(/\//g, '-')}.pdf`,
      );
    } catch {
      alert('Gagal mengunduh PDF');
    } finally {
      setDownloadingId(null);
    }
  };

  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada Surat OOT.</p>
        <p className="mt-1 text-sm text-gray-400">
          Klik &quot;Buat Surat OOT&quot; untuk memulai.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">Jenis</th>
            <th className="px-4 py-3">No. Surat</th>
            <th className="px-4 py-3">Distributor</th>
            <th className="px-4 py-3">Tanggal</th>
            <th className="px-4 py-3">Jml Item</th>
            <th className="px-4 py-3">Dibuat Oleh</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {orders.map((order) => (
            <tr key={order.id} className="hover:bg-gray-50">
              <td className="px-4 py-3">
                <span
                  className="inline-flex rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700"
                  title={order.docTitle}
                >
                  {order.docCode}
                </span>
              </td>
              <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                {order.letterNo}
              </td>
              <td className="px-4 py-3 font-medium text-gray-900">
                {order.vendor.name}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {new Date(order.letterDate).toLocaleDateString('id-ID')}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {order.items.length}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {order.createdBy?.name ?? '-'}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => handleDownload(order)}
                    disabled={downloadingId === order.id}
                    className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                  >
                    {downloadingId === order.id ? 'Mengunduh...' : '📄 PDF'}
                  </button>
                  <button
                    onClick={() => onDelete(order)}
                    className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Hapus
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
