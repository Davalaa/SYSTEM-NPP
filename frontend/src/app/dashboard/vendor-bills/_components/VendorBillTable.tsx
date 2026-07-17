'use client';

import type { VendorBill, VendorBillStatus } from '@/lib/types';
import { downloadPdf } from '@/lib/api';
import { useState } from 'react';

interface Props {
  bills: VendorBill[];
  onMarkPaid: (bill: VendorBill) => void;
  onCancel: (bill: VendorBill) => void;
  onCreatePayment: (bill: VendorBill) => void;
  onViewJournal?: (bill: VendorBill) => void;
}

const statusConfig: Record<VendorBillStatus, { label: string; className: string }> = {
  UNPAID:    { label: 'Belum Dibayar', className: 'bg-yellow-100 text-yellow-700' },
  PARTIAL:   { label: 'Sebagian',      className: 'bg-orange-100 text-orange-700' },
  PAID:      { label: 'Sudah Dibayar', className: 'bg-green-100 text-green-700' },
  CANCELLED: { label: 'Dibatalkan',    className: 'bg-red-100 text-red-700' },
};

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function VendorBillTable({ bills, onMarkPaid, onCancel, onCreatePayment, onViewJournal }: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (bill: VendorBill) => {
    setDownloadingId(bill.id);
    try {
      await downloadPdf(`/vendor-bills/${bill.id}/pdf`, `${bill.vendorBillNo}.pdf`);
    } catch (err) {
      alert('Gagal mengunduh PDF invoice pembayaran');
    } finally {
      setDownloadingId(null);
    }
  };
  if (bills.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada Vendor Bill.</p>
        <p className="mt-1 text-sm text-gray-400">
          Input faktur vendor saat barang sampai di gudang, atau buat dari Purchase Order yang sudah RECEIVED.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No. Vendor Bill</th>
            <th className="px-4 py-3">No. Faktur Vendor</th>
            <th className="px-4 py-3">Vendor</th>
            <th className="px-4 py-3">Referensi</th>
            <th className="px-4 py-3">Jatuh Tempo</th>
            <th className="px-4 py-3">Dibayar</th>
            <th className="px-4 py-3 text-right">Grand Total</th>
            <th className="px-4 py-3 text-right">Sisa Tagihan</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Dibuat Oleh</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {bills.map((bill) => {
            const { label, className } = statusConfig[bill.status];
            const isOverdue =
              (bill.status === 'UNPAID' || bill.status === 'PARTIAL') &&
              bill.dueDate &&
              new Date(bill.dueDate) < new Date();

            const alreadyPaid = (bill.vendorPayments ?? []).reduce(
              (sum, p) => sum + Number(p.amount),
              0,
            );
            const outstanding = Number(bill.grandTotal) - alreadyPaid;

            return (
              <tr key={bill.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                  {bill.vendorBillNo}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-gray-600">
                  {bill.vendorInvoiceNo || '-'}
                </td>
                <td className="px-4 py-3 font-medium text-gray-900">{bill.vendor.name}</td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {bill.purchaseOrder?.purchaseOrderNo ?? 'Faktur langsung'}
                </td>
                <td className="px-4 py-3 text-sm">
                  {bill.dueDate ? (
                    <span className={isOverdue ? 'font-medium text-red-600' : 'text-gray-500'}>
                      {new Date(bill.dueDate).toLocaleDateString('id-ID')}
                      {isOverdue && ' ⚠'}
                    </span>
                  ) : '-'}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {bill.paidAt ? new Date(bill.paidAt).toLocaleDateString('id-ID') : '-'}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {formatRupiah(bill.grandTotal)}
                </td>
                <td className="px-4 py-3 text-right">
                  {bill.status === 'UNPAID' || bill.status === 'PARTIAL' ? (
                    <span className="font-medium text-orange-600">
                      {formatRupiah(outstanding)}
                    </span>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
                    {label}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {bill.createdBy?.name ?? '-'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleDownload(bill)}
                      disabled={downloadingId === bill.id}
                      className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                      title="Download Invoice Pembayaran ke Vendor"
                    >
                      {downloadingId === bill.id ? 'Mengunduh...' : '📄 Invoice PDF'}
                    </button>

                    {onViewJournal && (
                      <button
                        onClick={() => onViewJournal(bill)}
                        className="rounded px-2 py-1 text-xs font-medium text-gray-700 bg-gray-200 hover:bg-gray-300"
                        title="Lihat Jurnal Akuntansi"
                      >
                        Lihat Jurnal
                      </button>
                    )}

                    {(bill.status === 'UNPAID' || bill.status === 'PARTIAL') && (
                      <button
                        onClick={() => onCreatePayment(bill)}
                        className="rounded px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50"
                      >
                        Bayar
                      </button>
                    )}

                    {bill.status === 'UNPAID' && (
                      <>
                        <button
                          onClick={() => onMarkPaid(bill)}
                          className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                        >
                          Tandai Lunas
                        </button>
                        <button
                          onClick={() => onCancel(bill)}
                          className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Batalkan
                        </button>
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