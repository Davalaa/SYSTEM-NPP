'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import WarehouseForm from './_components/WarehouseForm';
import WarehouseTable from './_components/WarehouseTable';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { Warehouse } from '@/lib/types';

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Warehouse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Warehouse | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchWarehouses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/warehouses');
      setWarehouses(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWarehouses();
  }, [fetchWarehouses]);

  const handleSubmit = async (data: Partial<Warehouse>) => {
    if (editTarget) {
      await api.put(`/warehouses/${editTarget.id}`, data);
    } else {
      await api.post('/warehouses', data);
    }
    setShowForm(false);
    setEditTarget(null);
    fetchWarehouses();
  };

  const handleEdit = (warehouse: Warehouse) => {
    setEditTarget(warehouse);
    setShowForm(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/warehouses/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchWarehouses();
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      <Header title="Master Gudang" />
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Total:{' '}
            <span className="font-medium text-gray-800">{warehouses.length}</span>{' '}
            gudang
          </p>
          <div className="flex items-center gap-2">
            <ExportButtons baseUrl="/warehouses" filename="daftar-gudang" />
            <button
              onClick={() => { setEditTarget(null); setShowForm(true); }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Tambah Gudang
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <WarehouseTable
            warehouses={warehouses}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
          />
        )}
      </div>

      {showForm && (
        <WarehouseForm
          initial={editTarget}
          onSubmit={handleSubmit}
          onCancel={() => { setShowForm(false); setEditTarget(null); }}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Hapus Gudang</h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus{' '}
              <span className="font-medium">{deleteTarget.name}</span>?
              Tindakan ini tidak dapat dibatalkan.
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