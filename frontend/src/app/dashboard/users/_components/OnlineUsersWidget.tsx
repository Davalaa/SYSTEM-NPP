'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';

interface OnlineUser {
  id: string;
  name: string;
  role: { name: string };
  lastActiveAt: string | null;
}

function timeAgo(iso: string | null) {
  if (!iso) return '-';
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'baru saja';
  const minutes = Math.floor(seconds / 60);
  return `${minutes} menit lalu`;
}

export default function OnlineUsersWidget() {
  const [users, setUsers] = useState<OnlineUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOnline = () => {
      api
        .get('/users/online')
        .then((res) => setUsers(res.data))
        .finally(() => setLoading(false));
    };
    fetchOnline();
    const interval = setInterval(fetchOnline, 30_000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return null;

  return (
    <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-green-500" />
        <p className="text-sm font-semibold text-gray-800">
          Sedang Online ({users.length})
        </p>
      </div>
      {users.length === 0 ? (
        <p className="text-xs text-gray-400">Tidak ada user yang sedang aktif.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-xs text-green-800"
            >
              <span className="font-medium">{u.name}</span>
              <span className="text-green-500">·</span>
              <span>{u.role.name}</span>
              <span className="text-green-500">·</span>
              <span className="text-green-600">{timeAgo(u.lastActiveAt)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
