"use client";

import type { Quotation, QuotationStatus } from "@/lib/types";
import { downloadPdf } from "@/lib/api";
import { useState } from "react";

interface Props {
  quotations: Quotation[];
  onAction: (quotation: Quotation) => void;
  onDelete: (quotation: Quotation) => void;
  onConvertToSO: (quotation: Quotation) => void;
}

const statusConfig: Record<
  QuotationStatus,
  { label: string; className: string }
> = {
  DRAFT: { label: "Draft", className: "bg-gray-100 text-gray-600" },
  WAITING_APPROVAL: {
    label: "Menunggu Approval",
    className: "bg-yellow-100 text-yellow-700",
  },
  APPROVED: { label: "Disetujui", className: "bg-green-100 text-green-700" },
  REJECTED: { label: "Ditolak", className: "bg-red-100 text-red-700" },
  CONVERTED: {
    label: "Dikonversi",
    className: "bg-purple-100 text-purple-700",
  },
};

function formatRupiah(value: number) {
  return Number(value).toLocaleString("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  });
}

export default function QuotationTable({
  quotations,
  onAction,
  onDelete,
  onConvertToSO,
}: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (q: Quotation) => {
    setDownloadingId(q.id);
    try {
      await downloadPdf(`/quotations/${q.id}/pdf`, `${q.quotationNo}.pdf`);
    } catch (err) {
      alert("Gagal mengunduh PDF");
    } finally {
      setDownloadingId(null);
    }
  };
  if (quotations.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada quotation.</p>
        <p className="mt-1 text-sm text-gray-400">
          Klik &quot;+ Buat Quotation&quot; untuk memulai.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No. Quotation</th>
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">Berlaku Sampai</th>
            <th className="px-4 py-3 text-right">Grand Total</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Sales</th>
            <th className="px-4 py-3">Dibuat Oleh</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {quotations.map((q) => {
            const { label, className } = statusConfig[q.status];
            return (
              <tr key={q.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                  {q.quotationNo}
                </td>
                <td className="px-4 py-3 font-medium text-gray-900">
                  {q.customer.name}
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {q.validUntil
                    ? new Date(q.validUntil).toLocaleDateString("id-ID")
                    : "-"}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {formatRupiah(q.grandTotal)}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
                  >
                    {label}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {q.sales?.name ?? "-"}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {q.createdBy?.name ?? "-"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleDownload(q)}
                      disabled={downloadingId === q.id}
                      className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                    >
                      {downloadingId === q.id ? 'Mengunduh...' : '📄 PDF'}
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    {(q.status === "DRAFT" ||
                      q.status === "WAITING_APPROVAL") && (
                      <button
                        onClick={() => onAction(q)}
                        className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                      >
                        Aksi
                      </button>
                    )}
                    {q.status === "APPROVED" && (
                      <button
                        onClick={() => onConvertToSO(q)}
                        className="rounded px-2 py-1 text-xs font-medium text-purple-600 hover:bg-purple-50"
                      >
                        → Konversi ke SO
                      </button>
                    )}
                    {q.status === "DRAFT" && (
                      <button
                        onClick={() => onDelete(q)}
                        className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Hapus
                      </button>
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
