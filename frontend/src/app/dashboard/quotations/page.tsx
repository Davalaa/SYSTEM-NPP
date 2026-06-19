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
  const [statusTarget, setStatusTarget] = useState<Quotation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Quotation | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [convertLoading, setConvertLoading] = useState(false);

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

  const handleConvertToSO = async (quotation: Quotation) => {
    if (!confirm(`Konversi ${quotation.quotationNo} ke Sales Order?`)) return;
    setConvertLoading(true);
    try {
      await api.post(`/sales-orders/from-quotation/${quotation.id}`, {});
      fetchQuotations();
      alert('Sales Order berhasil dibuat! Lihat di menu Sales Order.');
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Gagal mengkonversi');
    } finally {
      setConvertLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/quotations/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchQuotations();
    } finally {
      setDeleteLoading(false);
    }
  };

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

        {convertLoading && (
          <div className="mb-4 rounded-lg bg-purple-50 px-4 py-3 text-sm text-purple-700">
            Sedang mengkonversi ke Sales Order...
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <QuotationTable
            quotations={quotations}
            onAction={setStatusTarget}
            onDelete={setDeleteTarget}
            onConvertToSO={handleConvertToSO}
          />
        )}
      </div>

      {showForm && (
        <QuotationForm
          onSubmit={() => { setShowForm(false); fetchQuotations(); }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {statusTarget && (
        <UpdateStatusModal
          quotation={statusTarget}
          onDone={() => { setStatusTarget(null); fetchQuotations(); }}
          onCancel={() => setStatusTarget(null)}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              Hapus Quotation
            </h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus{' '}
              <span className="font-medium">{deleteTarget.quotationNo}</span>?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleteLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteLoading ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}