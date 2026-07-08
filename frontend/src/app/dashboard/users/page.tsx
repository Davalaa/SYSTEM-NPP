'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import UserForm from './_components/UserForm';
import UserTable from './_components/UserTable';
import OnlineUsersWidget from './_components/OnlineUsersWidget';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { User } from '@/lib/types';

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users');
      setUsers(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleFormSubmit = () => {
    setShowForm(false);
    setEditTarget(null);
    fetchUsers();
  };

  const handleEdit = (user: User) => {
    setEditTarget(user);
    setShowForm(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;

    setDeleteError('');
    setDeleteLoading(true);

    try {
      await api.delete(`/users/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchUsers();
    } catch (err: any) {
      setDeleteError(
        err.response?.data?.message ?? 'Gagal menonaktifkan user',
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const activeCount = users.filter((u) => u.status === 'ACTIVE').length;

  return (
    <div>
      <Header title="Manajemen User" />

      <div className="p-6">
        <OnlineUsersWidget />

        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            <span className="font-medium text-gray-800">
              {activeCount}
            </span>{' '}
            user aktif
            {' · '}
            <span className="font-medium text-gray-800">
              {users.length}
            </span>{' '}
            total
          </p>

          <div className="flex items-center gap-2">
            <ExportButtons baseUrl="/users" filename="daftar-user" />
            <button
              onClick={() => {
                setEditTarget(null);
                setShowForm(true);
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              + Tambah User
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <UserTable
            users={users}
            onEdit={handleEdit}
            onDelete={setDeleteTarget}
          />
        )}
      </div>

      {showForm && (
        <UserForm
          initial={editTarget}
          onSubmit={handleFormSubmit}
          onCancel={() => {
            setShowForm(false);
            setEditTarget(null);
          }}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              Nonaktifkan User
            </h3>

            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menonaktifkan{' '}
              <span className="font-medium">{deleteTarget.name}</span>?
              User tidak akan bisa login setelah dinonaktifkan.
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
                {deleteLoading ? 'Memproses...' : 'Nonaktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}