'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import UserForm from './_components/UserForm';
import UserTable from './_components/UserTable';
import OnlineUsersWidget from './_components/OnlineUsersWidget';
import PendingPasswordResets from './_components/PendingPasswordResets';
import AuditLogPanel from './_components/AuditLogPanel';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';
import type { User } from '@/lib/types';

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [statusModal, setStatusModal] = useState<{
    user: User;
    newStatus: 'ACTIVE' | 'INACTIVE';
  } | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');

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

  const handleStatusConfirm = async () => {
    if (!statusModal) return;

    setStatusError('');
    setStatusLoading(true);

    try {
      await api.patch(`/users/${statusModal.user.id}/status`, {
        status: statusModal.newStatus,
      });
      setStatusModal(null);
      fetchUsers();
    } catch (err: any) {
      setStatusError(
        err.response?.data?.message ?? 'Gagal mengubah status user',
      );
    } finally {
      setStatusLoading(false);
    }
  };

  const activeCount = users.filter((u) => u.status === 'ACTIVE').length;

  return (
    <div>
      <Header title="Manajemen User" />

      <div className="p-6">
        {getUser()?.role === 'SUPERADMIN' && <PendingPasswordResets />}
        {getUser()?.role === 'SUPERADMIN' && <AuditLogPanel />}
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
            onToggleStatus={(user, newStatus) =>
              setStatusModal({ user, newStatus })
            }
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

      {statusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">
              {statusModal.newStatus === 'ACTIVE'
                ? 'Aktifkan User'
                : 'Nonaktifkan User'}
            </h3>

            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin{' '}
              {statusModal.newStatus === 'ACTIVE'
                ? 'mengaktifkan kembali'
                : 'menonaktifkan'}{' '}
              <span className="font-medium">{statusModal.user.name}</span>?
              {statusModal.newStatus === 'INACTIVE' &&
                ' User tidak akan bisa login setelah dinonaktifkan.'}
            </p>

            {statusError && (
              <div className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {statusError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => {
                  setStatusModal(null);
                  setStatusError('');
                }}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>

              <button
                onClick={handleStatusConfirm}
                disabled={statusLoading}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                  statusModal.newStatus === 'ACTIVE'
                    ? 'bg-green-600 hover:bg-green-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {statusLoading
                  ? 'Memproses...'
                  : statusModal.newStatus === 'ACTIVE'
                  ? 'Aktifkan'
                  : 'Nonaktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}