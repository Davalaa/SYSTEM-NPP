'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';

interface PendingReset {
  id: string;
  otpCode: string;
  attempts: number;
  expiresAt: string;
  createdAt: string;
  user: { id: string; name: string; email: string };
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });

// Cuma dirender kalau yang login SUPERADMIN (dicek di UsersPage) — daftar
// ini nampilin kode OTP asli supaya SUPERADMIN bisa sampaikan manual
// (WA/telepon) ke user yang lupa password, karena sistem belum ada
// integrasi email/SMS buat kirim OTP otomatis.
export default function PendingPasswordResets() {
  const [requests, setRequests] = useState<PendingReset[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/auth/password-reset-requests');
      setRequests(res.data);
    } catch {
      // biarkan kosong kalau gagal, bukan blocker utama halaman
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
    const interval = setInterval(fetchRequests, 30000); // auto-refresh — OTP kedaluwarsa 15 menit
    return () => clearInterval(interval);
  }, [fetchRequests]);

  if (!loading && requests.length === 0) return null;

  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-5">
      <h2 className="mb-1 font-semibold text-amber-900">
        Permintaan Reset Password Menunggu
      </h2>
      <p className="mb-4 text-xs text-amber-700">
        Sampaikan kode OTP di bawah ke user yang bersangkutan secara manual (WA/telepon) —
        kode berlaku 15 menit sejak diminta.
      </p>

      {loading ? (
        <div className="py-4 text-center text-sm text-amber-600">Memuat...</div>
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded-lg bg-white px-4 py-3 shadow-sm"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{r.user.name}</p>
                <p className="text-xs text-gray-500">{r.user.email}</p>
                <p className="mt-0.5 text-[11px] text-gray-400">
                  Diminta {fmtTime(r.createdAt)} · Berlaku sampai {fmtTime(r.expiresAt)}
                  {r.attempts > 0 && ` · ${r.attempts}x salah coba`}
                </p>
              </div>
              <span className="rounded-lg bg-amber-100 px-3 py-1.5 font-mono text-lg font-bold tracking-widest text-amber-800">
                {r.otpCode}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
