'use client';

import type { User } from '@/lib/types';
import { getUser } from '@/lib/auth';

interface Props {
  users: User[];
  onEdit: (user: User) => void;
  onToggleStatus: (user: User, newStatus: 'ACTIVE' | 'INACTIVE') => void;
}

const roleColors: Record<string, string> = {
  SUPERADMIN: 'bg-purple-100 text-purple-700',
  ADMIN: 'bg-blue-100 text-blue-700',
  SALES: 'bg-green-100 text-green-700',
  PURCHASING: 'bg-orange-100 text-orange-700',
  FINANCE: 'bg-yellow-100 text-yellow-700',
  WAREHOUSE: 'bg-cyan-100 text-cyan-700',
  DIREKTUR: 'bg-red-100 text-red-700',
};

export default function UserTable({ users, onEdit, onToggleStatus }: Props) {
  const currentUser = getUser();

  if (users.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada data user.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">Nama</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Role</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Dibuat</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {users.map((u) => {
            const isSelf = u.id === currentUser?.id;
            return (
              <tr key={u.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">
                    {u.name}
                    {isSelf && (
                      <span className="ml-2 text-xs text-gray-400">(Anda)</span>
                    )}
                  </p>
                </td>
                <td className="px-4 py-3 text-gray-500">{u.email}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      roleColors[u.role.name] ?? 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {u.role.name}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      u.status === 'ACTIVE'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {u.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(u.createdAt).toLocaleDateString('id-ID')}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => onEdit(u)}
                      className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                    >
                      Edit
                    </button>
                    {/* Tidak bisa ubah status diri sendiri */}
                    {!isSelf && (
                      u.status === 'ACTIVE' ? (
                        <button
                          onClick={() => onToggleStatus(u, 'INACTIVE')}
                          className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Nonaktifkan
                        </button>
                      ) : (
                        <button
                          onClick={() => onToggleStatus(u, 'ACTIVE')}
                          className="rounded px-2 py-1 text-xs font-medium text-green-600 hover:bg-green-50"
                        >
                          Aktifkan
                        </button>
                      )
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}