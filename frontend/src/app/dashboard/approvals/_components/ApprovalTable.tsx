'use client';

import type { Approval, ApprovalStatus } from '@/lib/types';

interface Props {
  approvals: Approval[];
  onApprove: (approval: Approval) => void;
  onReject: (approval: Approval) => void;
}

type ApprovalWithRequester = Approval & {
  requestedBy?: {
    id: string;
    name: string | null;
    email?: string | null;
  } | null;
};

const statusConfig: Record<ApprovalStatus, { label: string; className: string }> = {
  PENDING:  { label: 'Menunggu', className: 'bg-yellow-100 text-yellow-700' },
  APPROVED: { label: 'Disetujui', className: 'bg-green-100 text-green-700' },
  REJECTED: { label: 'Ditolak',   className: 'bg-red-100 text-red-700' },
};

const moduleLabel: Record<string, string> = {
  QUOTATION: 'Quotation',
  PURCHASE_REQUEST: 'Purchase Request',
};

export default function ApprovalTable({ approvals, onApprove, onReject }: Props) {
  if (approvals.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Tidak ada approval yang perlu ditindaklanjuti.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">Modul</th>
            <th className="px-4 py-3">Reference ID</th>
            <th className="px-4 py-3">Diminta Oleh</th>
            <th className="px-4 py-3">Catatan</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Tanggal</th>
            <th className="px-4 py-3">Log</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {approvals.map((a) => {
            const approval = a as ApprovalWithRequester;
            const { label, className } = statusConfig[approval.status];

            const requestedByName =
              approval.requestedBy?.name ??
              (approval.requestedById
                ? approval.requestedById.slice(0, 8) + '...'
                : '-');

            return (
              <tr key={a.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                    {moduleLabel[a.module] ?? a.module}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-gray-600">
                  {a.referenceId.slice(0, 8)}...
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {requestedByName}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500 max-w-xs truncate">
                  {a.note ?? '-'}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
                    {label}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(a.createdAt).toLocaleDateString('id-ID')}
                </td>
                <td className="px-4 py-3 text-xs text-gray-400">
                  {a.logs.length > 0
                    ? `${a.logs[a.logs.length - 1].action} oleh ${a.logs[a.logs.length - 1].approverId?.slice(0, 6) ?? 'sistem'}`
                    : '-'}
                </td>
                <td className="px-4 py-3">
                  {a.status === 'PENDING' && (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => onApprove(a)}
                        className="rounded px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50"
                      >
                        Setujui
                      </button>
                      <button
                        onClick={() => onReject(a)}
                        className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Tolak
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}