'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import ApprovalTable from './_components/ApprovalTable';
import api from '@/lib/api';
import type { Approval } from '@/lib/types';

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionTarget, setActionTarget] = useState<{
    approval: Approval;
    type: 'approve' | 'reject';
  } | null>(null);
  const [note, setNote] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchApprovals = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const res = await api.get('/approvals');
      setApprovals(res.data);
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal memuat data approval');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  const handleAction = async () => {
    if (!actionTarget) return;

    setActionLoading(true);
    setError('');

    try {
      const endpoint = actionTarget.type === 'approve' ? 'approve' : 'reject';

      await api.post(`/approvals/${actionTarget.approval.id}/${endpoint}`, {
        note: note || undefined,
      });

      setActionTarget(null);
      setNote('');
      fetchApprovals();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal memproses approval');
    } finally {
      setActionLoading(false);
    }
  };

  const pendingCount = approvals.filter((a) => a.status === 'PENDING').length;
  const approvedCount = approvals.filter((a) => a.status === 'APPROVED').length;
  const rejectedCount = approvals.filter((a) => a.status === 'REJECTED').length;

  return (
    <div>
      <Header title="Approval Inbox" />

      <div className="p-6">
        {error && !actionTarget && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {pendingCount > 0 && (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-yellow-50 px-5 py-4 text-sm text-yellow-700">
            <span className="text-lg">🔔</span>
            <span>
              Ada <span className="font-bold">{pendingCount} approval</span>{' '}
              yang menunggu tindakan Anda.
            </span>
          </div>
        )}

        <div className="mb-6 grid grid-cols-3 gap-4">
          {[
            {
              label: 'Menunggu',
              value: pendingCount,
              color: 'text-yellow-600',
            },
            {
              label: 'Disetujui',
              value: approvedCount,
              color: 'text-green-600',
            },
            {
              label: 'Ditolak',
              value: rejectedCount,
              color: 'text-red-600',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold ${stat.color}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <ApprovalTable
            approvals={approvals}
            onApprove={(a) =>
              setActionTarget({
                approval: a,
                type: 'approve',
              })
            }
            onReject={(a) =>
              setActionTarget({
                approval: a,
                type: 'reject',
              })
            }
          />
        )}
      </div>

      {actionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              {actionTarget.type === 'approve'
                ? '✓ Setujui Approval'
                : '✕ Tolak Approval'}
            </h3>

            <p className="mt-1 text-xs text-gray-400">
              Modul: {actionTarget.approval.module}
            </p>

            {error && (
              <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Catatan (opsional)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Alasan approval / penolakan"
                rows={3}
                className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => {
                  setActionTarget(null);
                  setNote('');
                  setError('');
                }}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>

              <button
                onClick={handleAction}
                disabled={actionLoading}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                  actionTarget.type === 'approve'
                    ? 'bg-green-600 hover:bg-green-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {actionLoading
                  ? 'Memproses...'
                  : actionTarget.type === 'approve'
                    ? 'Setujui'
                    : 'Tolak'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}