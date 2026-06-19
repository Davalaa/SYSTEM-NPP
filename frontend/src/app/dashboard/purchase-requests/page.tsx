'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import PRTable from './_components/PRTable';
import PRForm from './_components/PRForm';
import PRActionModal from './_components/PRActionModal';
import CreatePOModal from '../purchase-orders/_components/CreatePOModal';
import api from '@/lib/api';
import type { PurchaseRequest } from '@/lib/types';

export default function PurchaseRequestsPage() {
  const [prs, setPRs] = useState<PurchaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [actionTarget, setActionTarget] = useState<PurchaseRequest | null>(null);
  const [convertTarget, setConvertTarget] = useState<PurchaseRequest | null>(null);

  const fetchPRs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/purchase-requests');
      setPRs(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPRs();
  }, [fetchPRs]);

  const draftCount = prs.filter((p) => p.status === 'DRAFT').length;
  const waitingCount = prs.filter((p) => p.status === 'WAITING_APPROVAL').length;
  const approvedCount = prs.filter((p) => p.status === 'APPROVED').length;

  return (
    <div>
      <Header title="Purchase Request" />
      <div className="p-6">
        <div className="mb-6 grid grid-cols-4 gap-4">
          {[
            { label: 'Total PR', value: prs.length, color: 'text-gray-900' },
            { label: 'Draft', value: draftCount, color: 'text-gray-600' },
            { label: 'Menunggu Approval', value: waitingCount, color: 'text-yellow-600' },
            { label: 'Disetujui', value: approvedCount, color: 'text-green-600' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="mb-4 flex justify-end">
          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Buat PR
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <PRTable
            prs={prs}
            onAction={setActionTarget}
            onConvertToPO={setConvertTarget}
          />
        )}
      </div>

      {showForm && (
        <PRForm
          onSubmit={() => { setShowForm(false); fetchPRs(); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {actionTarget && (
        <PRActionModal
          pr={actionTarget}
          onDone={() => { setActionTarget(null); fetchPRs(); }}
          onCancel={() => setActionTarget(null)}
        />
      )}

      {convertTarget && (
        <CreatePOModal
          pr={convertTarget}
          onDone={() => { setConvertTarget(null); fetchPRs(); }}
          onCancel={() => setConvertTarget(null)}
        />
      )}
    </div>
  );
}