'use client';

import { useState } from 'react';
import type { SalesOrder, SalesOrderStatus } from '@/lib/types';
import { downloadPdf } from '@/lib/api';

interface Props {
  orders: SalesOrder[];
  onConfirm: (order: SalesOrder) => void;
  onCancel: (order: SalesOrder) => void;
  onCreateInvoice: (order: SalesOrder) => void;
  onEdit: (order: SalesOrder) => void;
}

const statusConfig: Record<
  SalesOrderStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: 'Draft',
    className: 'bg-gray-100 text-gray-600',
  },
  CONFIRMED: {
    label: 'Dikonfirmasi',
    className: 'bg-green-100 text-green-700',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    className: 'bg-red-100 text-red-700',
  },
};

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function SOTable({
  orders,
  onConfirm,
  onCancel,
  onCreateInvoice,
  onEdit,
}: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadSuratJalan = async (o: SalesOrder) => {
    setDownloadingId(o.id);
    try {
      await downloadPdf(
        `/sales-orders/${o.id}/pdf`,
        `Surat-Jalan-${o.salesOrderNo}.pdf`,
      );
    } catch (err) {
      alert('Gagal mengunduh surat jalan');
    } finally {
      setDownloadingId(null);
    }
  };

  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada Sales Order.</p>
        <p className="mt-1 text-sm text-gray-400">
          Klik &quot;+ Buat Sales Order&quot; untuk memulai.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No. SO</th>
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">Dibuat Oleh</th>
            <th className="px-4 py-3">Dikonfirmasi Oleh</th>
            <th className="px-4 py-3 text-right">Grand Total</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Tanggal</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {orders.map((o) => {
            const { label, className } = statusConfig[o.status];

            return (
              <tr key={o.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                  {o.salesOrderNo}
                </td>

                <td className="px-4 py-3 font-medium text-gray-900">
                  {o.customer.name}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {o.createdBy?.name ?? '-'}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {o.confirmedBy?.name ?? '-'}
                </td>

                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {formatRupiah(o.grandTotal)}
                </td>

                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
                  >
                    {label}
                  </span>
                </td>

                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(o.createdAt).toLocaleDateString('id-ID')}
                </td>

                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    {o.status === 'DRAFT' && (
                      <>
                        <button
                          onClick={() => onEdit(o)}
                          className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => onConfirm(o)}
                          className="rounded px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50"
                        >
                          Konfirmasi
                        </button>

                        <button
                          onClick={() => onCancel(o)}
                          className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Batalkan
                        </button>
                      </>
                    )}

                    {o.status === 'CONFIRMED' && (
                      <>
                        <button
                          onClick={() => handleDownloadSuratJalan(o)}
                          disabled={downloadingId === o.id}
                          className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                        >
                          {downloadingId === o.id ? 'Mengunduh...' : '📄 Surat Jalan'}
                        </button>
                        {o.invoices && o.invoices.length > 0 ? (
                          <span
                            className="rounded px-2 py-1 text-xs font-medium text-gray-400"
                            title={`Sudah dibuat: ${o.invoices[0].invoiceNo}`}
                          >
                            ✓ Invoice Dibuat
                          </span>
                        ) : (
                          <button
                            onClick={() => onCreateInvoice(o)}
                            className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                          >
                            Buat Invoice
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}