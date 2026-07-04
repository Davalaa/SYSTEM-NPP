"use client";

import type { Invoice, InvoiceStatus } from "@/lib/types";
import { downloadPdf } from "@/lib/api";
import { useState } from "react";

interface Props {
  invoices: Invoice[];
  onMarkPaid: (invoice: Invoice) => void;
  onCancel: (invoice: Invoice) => void;
  onCreatePayment: (invoice: Invoice) => void;
}

const statusConfig: Record<
  InvoiceStatus,
  { label: string; className: string }
> = {
  UNPAID: {
    label: "Belum Lunas",
    className: "bg-yellow-100 text-yellow-700",
  },
  PARTIAL: {
    label: "Sebagian",
    className: "bg-orange-100 text-orange-700",
  },
  PAID: {
    label: "Lunas",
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

export default function InvoiceTable({
  invoices,
  onMarkPaid,
  onCancel,
  onCreatePayment,
}: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (inv: Invoice) => {
    setDownloadingId(inv.id);
    try {
      await downloadPdf(`/invoices/${inv.id}/pdf`, `${inv.invoiceNo}.pdf`);
    } catch (err) {
      alert("Gagal mengunduh PDF");
    } finally {
      setDownloadingId(null);
    }
  };

  if (invoices.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada invoice.</p>
        <p className="mt-1 text-sm text-gray-400">
          Buat invoice dari Sales Order yang sudah CONFIRMED.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No. Invoice</th>
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">No. SO</th>
            <th className="px-4 py-3">Jatuh Tempo</th>
            <th className="px-4 py-3">Dibayar</th>
            <th className="px-4 py-3 text-right">Grand Total</th>
            <th className="px-4 py-3 text-right">Sisa Tagihan</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Dibuat Oleh</th>
            <th className="px-4 py-3">Tanggal</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {invoices.map((inv) => {
            const { label, className } = statusConfig[inv.status];

            const isOverdue =
              (inv.status === "UNPAID" || inv.status === "PARTIAL") &&
              inv.dueDate &&
              new Date(inv.dueDate) < new Date();

            const alreadyPaid = (inv.payments ?? []).reduce(
              (sum, p) => sum + Number(p.amount),
              0,
            );
            const outstanding = Number(inv.grandTotal) - alreadyPaid;

            return (
              <tr key={inv.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                  {inv.invoiceNo}
                </td>

                <td className="px-4 py-3 font-medium text-gray-900">
                  {inv.customer.name}
                </td>

                <td className="px-4 py-3 text-xs text-gray-500">
                  {inv.salesOrder.salesOrderNo}
                </td>

                <td className="px-4 py-3 text-sm">
                  {inv.dueDate ? (
                    <span
                      className={
                        isOverdue ? "font-medium text-red-600" : "text-gray-500"
                      }
                    >
                      {new Date(inv.dueDate).toLocaleDateString("id-ID")}
                      {isOverdue && " ⚠"}
                    </span>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>

                <td className="px-4 py-3 text-xs text-gray-500">
                  {inv.paidAt
                    ? new Date(inv.paidAt).toLocaleDateString("id-ID")
                    : "-"}
                </td>

                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {formatRupiah(inv.grandTotal)}
                </td>

                <td className="px-4 py-3 text-right">
                  {inv.status === "UNPAID" || inv.status === "PARTIAL" ? (
                    <span className="font-medium text-orange-600">
                      {formatRupiah(outstanding)}
                    </span>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>

                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
                  >
                    {label}
                  </span>
                </td>

                <td className="px-4 py-3 text-xs text-gray-500">
                  {inv.createdBy?.name ?? "-"}
                </td>

                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(inv.createdAt).toLocaleDateString("id-ID")}
                </td>

                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleDownload(inv)}
                      disabled={downloadingId === inv.id}
                      className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                    >
                      {downloadingId === inv.id ? "Mengunduh..." : "📄 PDF"}
                    </button>

                    {(inv.status === "UNPAID" || inv.status === "PARTIAL") && (
                      <button
                        onClick={() => onCreatePayment(inv)}
                        className="rounded px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50"
                      >
                        Catat Payment
                      </button>
                    )}

                    {inv.status === "UNPAID" && (
                      <>
                        <button
                          onClick={() => onMarkPaid(inv)}
                          className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                        >
                          Tandai Lunas
                        </button>
                        <button
                          onClick={() => onCancel(inv)}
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