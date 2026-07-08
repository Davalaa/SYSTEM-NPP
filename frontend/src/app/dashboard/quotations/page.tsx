'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import QuotationTable from './_components/QuotationTable';
import QuotationForm from './_components/QuotationForm';
import UpdateStatusModal from './_components/UpdateStatusModal';
import api from '@/lib/api';
import type { Quotation } from '@/lib/types';

export default function QuotationsPage() {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Quotation | null>(null);
  const [statusTarget, setStatusTarget] = useState<Quotation | null>(null);

  const fetchQuotations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/quotations');
      setQuotations(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQuotations();
  }, [fetchQuotations]);

  const draftCount = quotations.filter((q) => q.status === 'DRAFT').length;
  const approvedCount = quotations.filter((q) => q.status === 'APPROVED').length;

  return (
    <div>
      <Header title="Quotation" />
      <div className="p-6">

        {/* Ringkasan */}
        <div className="mb-6 grid grid-cols-3 gap-4">
          {[
            { label: 'Total Quotation', value: quotations.length, color: 'text-gray-900' },
            { label: 'Draft', value: draftCount, color: 'text-gray-600' },
            { label: 'Disetujui', value: approvedCount, color: 'text-green-600' },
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

        <div className="mb-4 flex justify-end">
          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Buat Quotation
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <QuotationTable
            quotations={quotations}
            onAction={setStatusTarget}
            onEdit={setEditTarget}
          />
        )}
      </div>

      {(showForm || editTarget) && (
        <QuotationForm
          initial={editTarget}
          onSubmit={() => { setShowForm(false); setEditTarget(null); fetchQuotations(); }}
          onCancel={() => { setShowForm(false); setEditTarget(null); }}
        />
      )}

      {statusTarget && (
        <UpdateStatusModal
          quotation={statusTarget}
          onDone={() => { setStatusTarget(null); fetchQuotations(); }}
          onCancel={() => setStatusTarget(null)}
        />
      )}
    </div>
  );
}