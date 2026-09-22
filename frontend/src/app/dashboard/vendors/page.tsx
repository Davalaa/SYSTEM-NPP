'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import VendorForm from './_components/VendorForm';
import VendorTable from './_components/VendorTable';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { Vendor } from '@/lib/types';

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Vendor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Vendor | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [search, setSearch] = useState('');

  const fetchVendors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/vendors');
      setVendors(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  const filteredVendors = vendors.filter((v) =>
    v.name.toLowerCase().includes(search.toLowerCase()) ||
    (v.phone ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (v.email ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (data: Partial<Vendor>) => {
    if (editTarget) {
      await api.put(`/vendors/${editTarget.id}`, data);
    } else {
      await api.post('/vendors', data);
    }
    setShowForm(false);
    setEditTarget(null);
    fetchVendors();
  };

  const handleEdit = (vendor: Vendor) => {
    setEditTarget(vendor);
    setShowForm(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteError('');
    setDeleteLoading(true);
    try {
      await api.delete(`/vendors/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchVendors();
    } catch (err: any) {
      setDeleteError(err.response?.data?.message ?? 'Gagal menghapus vendor');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      <Header title="Master Vendor" />

      <div className="p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <input
              type="text"
              placeholder="Cari vendor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-80 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none"
            />
            <p className="text-sm text-gray-500">
              Total:{' '}
              <span className="font-medium text-gray-800">
                {filteredVendors.length}
              </span>{' '}
              vendor
            </p>
          </div>

          <div className="flex items-center gap-2">
            <ExportButtons baseUrl="/vendors" filename="daftar-vendor" />
            <button
              onClick={() => {
                setEditTarget(null);
                setShowForm(true);
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Tambah Vendor
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <VendorTable
            vendors={filteredVendors}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
          />
        )}
      </div>

      {showForm && (
        <VendorForm
          initial={editTarget}
          onSubmit={handleSubmit}
          onCancel={() => {
            setShowForm(false);
            setEditTarget(null);
          }}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Hapus Vendor</h3>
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
                onClick={() => { setDeleteTarget(null); setDeleteError(''); }}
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
