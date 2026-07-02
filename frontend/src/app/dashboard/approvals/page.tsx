'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import ApprovalTable from './_components/ApprovalTable';
import api from '@/lib/api';
import type { Approval } from '@/lib/types';

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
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

  const pendingCount = approvals.filter((a) => a.status === 'PENDING').length;
  const approvedCount = approvals.filter((a) => a.status === 'APPROVED').length;
  const rejectedCount = approvals.filter((a) => a.status === 'REJECTED').length;

  return (
    <div>
      <Header title="Approval Inbox" />

      <div className="p-6">
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {pendingCount > 0 && (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-yellow-50 px-5 py-4 text-sm text-yellow-700">
            <span className="text-lg">🔔</span>
            <span>
              Ada <span className="font-bold">{pendingCount} approval</span>{' '}
              yang menunggu tindakan Anda. Klik tombol <span className="font-semibold">&quot;Periksa &amp; Approve&quot;</span> untuk menuju ke halaman dokumen bersangkutan.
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
          <ApprovalTable approvals={approvals} />
        )}
      </div>
    </div>
  );
}