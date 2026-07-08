'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import CustomerForm from './_components/CustomerForm';
import CustomerTable from './_components/CustomerTable';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { Customer } from '@/lib/types';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/customers');
      setCustomers(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleSubmit = async (data: Partial<Customer>) => {
    if (editTarget) {
      await api.put(`/customers/${editTarget.id}`, data);
    } else {
      await api.post('/customers', data);
    }

    setShowForm(false);
    setEditTarget(null);
    fetchCustomers();
  };

  const handleEdit = (customer: Customer) => {
    setEditTarget(customer);
    setShowForm(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;

    setDeleteError('');
    setDeleteLoading(true);

    try {
      await api.delete(`/customers/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchCustomers();
    } catch (err: any) {
      setDeleteError(err.response?.data?.message ?? 'Gagal menghapus customer');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      <Header title="Master Customer" />

      <div className="p-6">
        {/* Toolbar */}
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Total:{' '}
            <span className="font-medium text-gray-800">
              {customers.length}
            </span>{' '}
            customer
          </p>

          <div className="flex items-center gap-2">
            <ExportButtons baseUrl="/customers" filename="daftar-customer" />
            <button
              onClick={() => {
                setEditTarget(null);
                setShowForm(true);
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Tambah Customer
            </button>
          </div>
        </div>

        {/* Tabel */}
        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <CustomerTable
            customers={customers}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
          />
        )}
      </div>

      {/* Modal Form */}
      {showForm && (
        <CustomerForm
          initial={editTarget}
          onSubmit={handleSubmit}
          onCancel={() => {
            setShowForm(false);
            setEditTarget(null);
          }}
        />
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              Hapus Customer
            </h3>

            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus{' '}
              <span className="font-medium">{deleteTarget.name}</span>?
              Tindakan ini tidak dapat dibatalkan.
            </p>

            {deleteError && (
              <div className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError('');
                }}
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