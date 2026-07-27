"use client";

import type { Invoice, InvoiceStatus } from "@/lib/types";
import { downloadPdf } from "@/lib/api";
import { useState, Fragment } from "react";

interface Props {
  invoices: Invoice[];
  onMarkPaid: (invoice: Invoice) => void;
  onCancel: (invoice: Invoice) => void;
  onCreatePayment: (invoice: Invoice) => void;
  onRefresh?: () => void;
  onViewJournal?: (invoice: Invoice) => void;
  onCloseWithAdjustment?: (invoice: Invoice) => void;
  canCloseWithAdjustment?: boolean;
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
  CLOSED_WITH_ADJUSTMENT: {
    label: "Ditutup (Penyesuaian)",
    className: "bg-purple-100 text-purple-700",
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

// Hitung DPP (Dasar Pengenaan Pajak) dari items invoice
// item.total sudah harga sebelum PPN (lihat sales-orders.service.ts: lineTotal
// dihitung dulu, baru taxAmount = lineTotal * taxRate% — taxAmount TIDAK
// termasuk di dalam item.total), jadi jangan dikurangi taxAmount lagi di sini.
function calcDpp(inv: Invoice): number {
  if (inv.items && inv.items.length > 0) {
    return inv.items.reduce((sum, item) => sum + Number(item.total), 0);
  }
  return Number(inv.subtotal);
}

// inv.tax adalah RATE (%), bukan nominal — jangan dipakai langsung sebagai
// nominal PPN. Kalau items tidak ke-load, turunkan dari grandTotal (lihat
// InvoicesService: grandTotal = subtotal - discount + totalTax + shippingCost).
function calcPpn(inv: Invoice): number {
  if (inv.items && inv.items.length > 0) {
    return inv.items.reduce(
      (sum, item) => sum + Number(item.taxAmount ?? 0),
      0,
    );
  }
  return (
    Number(inv.grandTotal) -
    Number(inv.subtotal) +
    Number(inv.discount) -
    Number(inv.shippingCost ?? 0)
  );
}

export default function InvoiceTable({
  invoices,
  onMarkPaid,
  onCancel,
  onCreatePayment,
  onViewJournal,
  onCloseWithAdjustment,
  canCloseWithAdjustment,
}: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleDownload = async (inv: Invoice) => {
    setDownloadingId(inv.id);
    try {
      await downloadPdf(`/invoices/${inv.id}/pdf`, `${inv.invoiceNo}.pdf`);
    } catch {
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
            <th className="px-4 py-3"></th>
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

            const isExpanded = expandedId === inv.id;
            const dpp = calcDpp(inv);
            const ppn = calcPpn(inv);

            return (
              <Fragment key={inv.id}>
                <tr className="hover:bg-gray-50">
                  {/* Toggle expand untuk lihat breakdown DPP/PPN */}
                  <td className="px-3 py-3">
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : inv.id)}
                      className="text-gray-400 hover:text-gray-600 text-xs"
                      title="Lihat detail DPP & PPN"
                    >
                      {isExpanded ? "▲" : "▼"}
                    </button>
                  </td>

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

                      {(inv.status === "UNPAID" || inv.status === "PARTIAL") &&
                        canCloseWithAdjustment &&
                        onCloseWithAdjustment && (
                          <button
                            onClick={() => onCloseWithAdjustment(inv)}
                            className="rounded px-2 py-1 text-xs font-medium text-purple-600 hover:bg-purple-50"
                            title="Tutup invoice dengan mencatat selisih kecil sebagai penyesuaian"
                          >
                            Tutup dgn Penyesuaian
                          </button>
                        )}
                    </div>
                  </td>
                </tr>

                {/* Baris expand: breakdown DPP / PPN / Total */}
                {isExpanded && (
                  <tr className="bg-blue-50">
                    <td colSpan={12} className="px-8 py-3">
                      <div className="flex items-center gap-8 text-sm">
                        <span className="text-gray-500 font-medium">Rincian Pajak:</span>
                        <div className="flex gap-6">
                          <div>
                            <span className="text-xs text-gray-500">DPP (Dasar Pengenaan Pajak)</span>
                            <p className="font-semibold text-gray-800">{formatRupiah(dpp)}</p>
                          </div>
                          <div className="border-l border-gray-200 pl-6">
                            <span className="text-xs text-gray-500">Total PPN</span>
                            <p className="font-semibold text-blue-700">{formatRupiah(ppn)}</p>
                          </div>
                          {Number(inv.shippingCost ?? 0) > 0 && (
                            <div className="border-l border-gray-200 pl-6">
                              <span className="text-xs text-gray-500">Ongkos Kirim</span>
                              <p className="font-semibold text-gray-800">{formatRupiah(Number(inv.shippingCost))}</p>
                            </div>
                          )}
                          <div className="border-l border-gray-200 pl-6">
                            <span className="text-xs text-gray-500">Total Tagihan</span>
                            <p className="font-bold text-gray-900">{formatRupiah(Number(inv.grandTotal))}</p>
                          </div>
                        </div>
                        {ppn === 0 && (
                          <span className="ml-4 text-xs text-amber-600 bg-amber-100 px-2 py-0.5 rounded">
                            Tidak ada PPN (semua item bebas pajak)
                          </span>
                        )}
                        {onViewJournal && (
                          <button
                            onClick={() => onViewJournal(inv)}
                            className="ml-auto rounded bg-gray-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-700"
                          >
                            Lihat Jurnal (View Journal)
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}