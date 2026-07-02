"use client";

import type { PurchaseOrder, POStatus } from "@/lib/types";
import { downloadPdf } from "@/lib/api";
import { useState } from "react";

interface Props {
  orders: PurchaseOrder[];
  onMarkOrdered: (po: PurchaseOrder) => void;
  onReceive: (po: PurchaseOrder) => void;
  onCancel: (po: PurchaseOrder) => void;
  onCreateVendorBill: (po: PurchaseOrder) => void;
}

const statusConfig: Record<POStatus, { label: string; className: string }> = {
  DRAFT: {
    label: "Draft",
    className: "bg-gray-100 text-gray-600",
  },
  ORDERED: {
    label: "Dipesan",
    className: "bg-blue-100 text-blue-700",
  },
  RECEIVED: {
    label: "Diterima",
    className: "bg-green-100 text-green-700",
  },
  CANCELLED: {
    label: "Dibatalkan",
    className: "bg-red-100 text-red-700",
  },
};

function formatRupiah(value: number) {
  return Number(value).toLocaleString("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  });
}

export default function POTable({
  orders,
  onMarkOrdered,
  onReceive,
  onCancel,
  onCreateVendorBill,
}: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (po: PurchaseOrder) => {
    setDownloadingId(po.id);
    try {
      await downloadPdf(
        `/purchase-orders/${po.id}/pdf`,
        `${po.purchaseOrderNo}.pdf`,
      );
    } catch (err) {
      alert("Gagal mengunduh PDF");
    } finally {
      setDownloadingId(null);
    }
  };
  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada Purchase Order.</p>
        <p className="mt-1 text-sm text-gray-400">
          Buat PO dari Purchase Request yang sudah APPROVED.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No. PO</th>
            <th className="px-4 py-3">Vendor</th>
            <th className="px-4 py-3">Dari PR</th>
            <th className="px-4 py-3 text-right">Grand Total</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Dibuat Oleh</th>
            <th className="px-4 py-3">Tanggal</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {orders.map((po) => {
            const { label, className } = statusConfig[po.status];

            return (
              <tr key={po.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                  {po.purchaseOrderNo}
                </td>

                <td className="px-4 py-3 font-medium text-gray-900">
                  {po.vendor.name}
                </td>

                <td className="px-4 py-3 text-xs text-gray-500">
                  {po.purchaseRequest?.requestNo ?? "-"}
                </td>

                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {formatRupiah(po.grandTotal)}
                </td>

                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
                  >
                    {label}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {po.createdBy?.name ?? "-"}
                </td>
                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(po.createdAt).toLocaleDateString("id-ID")}
                </td>

                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleDownload(po)}
                      disabled={downloadingId === po.id}
                      className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                    >
                      {downloadingId === po.id ? "Mengunduh..." : "📄 PDF"}
                    </button>

                    {po.status === "DRAFT" && (
                      <>
                        <button
                          onClick={() => onMarkOrdered(po)}
                          className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                        >
                          Tandai Dipesan
                        </button>

                        <button
                          onClick={() => onCancel(po)}
                          className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Batalkan
                        </button>
                      </>
                    )}

                    {po.status === "ORDERED" && (
                      <>
                        <button
                          onClick={() => onReceive(po)}
                          className="rounded px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50"
                        >
                          Terima Barang
                        </button>

                        <button
                          onClick={() => onCancel(po)}
                          className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Batalkan
                        </button>
                      </>
                    )}

                    {po.status === "RECEIVED" && (
                      po.vendorBills && po.vendorBills.length > 0 ? (
                        <span className="inline-flex rounded bg-purple-50 px-2 py-1 text-xs font-medium text-purple-700">
                          ✓ Tagihan Dibuat
                        </span>
                      ) : (
                        <button
                          onClick={() => onCreateVendorBill(po)}
                          className="rounded px-2 py-1 text-xs font-medium text-purple-600 hover:bg-purple-50"
                        >
                          Buat Vendor Bill
                        </button>
                      )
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
