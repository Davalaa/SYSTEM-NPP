'use client';

import { useState } from 'react';
import { downloadPdf } from '@/lib/api';
import type { PurchaseRequest, PRStatus } from '@/lib/types';

interface Props {
  prs: PurchaseRequest[];
  onAction: (pr: PurchaseRequest) => void;
  onConvertToPO: (pr: PurchaseRequest) => void;
}

const statusConfig: Record<PRStatus, { label: string; className: string }> = {
  DRAFT:            { label: 'Draft',             className: 'bg-gray-100 text-gray-600' },
  WAITING_APPROVAL: { label: 'Menunggu Approval', className: 'bg-yellow-100 text-yellow-700' },
  APPROVED:         { label: 'Disetujui',         className: 'bg-green-100 text-green-700' },
  REJECTED:         { label: 'Ditolak',           className: 'bg-red-100 text-red-700' },
  CONVERTED:        { label: 'Dikonversi ke PO',  className: 'bg-purple-100 text-purple-700' },
  CANCELLED:        { label: 'Dibatalkan',        className: 'bg-gray-100 text-gray-400' },
};

export default function PRTable({ prs, onAction, onConvertToPO }: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (pr: PurchaseRequest) => {
    setDownloadingId(pr.id);
    try {
      await downloadPdf(`/purchase-requests/${pr.id}/pdf`, `${pr.requestNo}.pdf`);
    } catch {
      alert('Gagal mengunduh PDF');
    } finally {
      setDownloadingId(null);
    }
  };

  if (prs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada Purchase Request.</p>
        <p className="mt-1 text-sm text-gray-400">
          Klik &quot;+ Buat PR&quot; untuk memulai.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No. PR</th>
            <th className="px-4 py-3">Diminta Oleh</th>
            <th className="px-4 py-3 text-right">Jumlah Item</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Disetujui Oleh</th>
            <th className="px-4 py-3">Catatan</th>
            <th className="px-4 py-3">Tanggal</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {prs.map((pr) => {
            const { label, className } = statusConfig[pr.status];
            return (
              <tr key={pr.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                  {pr.requestNo}
                </td>
                <td className="px-4 py-3 text-gray-700">
                  {pr.requestedBy?.name ?? '-'}
                </td>
                <td className="px-4 py-3 text-right text-gray-700">
                  {pr.items.length} item
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
                    {label}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {pr.approvedBy?.name ?? '-'}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500 max-w-xs truncate">
                  {pr.note ?? '-'}
                </td>
                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(pr.createdAt).toLocaleDateString('id-ID')}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleDownload(pr)}
                      disabled={downloadingId === pr.id}
                      className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                    >
                      {downloadingId === pr.id ? 'Mengunduh...' : '📄 PDF'}
                    </button>
                    {(pr.status === 'DRAFT' || pr.status === 'WAITING_APPROVAL') && (
                      <button
                        onClick={() => onAction(pr)}
                        className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                      >
                        Aksi
                      </button>
                    )}
                    {pr.status === 'APPROVED' && (
                      <button
                        onClick={() => onConvertToPO(pr)}
                        className="rounded px-2 py-1 text-xs font-medium text-purple-600 hover:bg-purple-50"
                      >
                        → Buat PO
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