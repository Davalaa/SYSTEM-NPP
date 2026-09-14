'use client';

import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';

interface AuditLogEntry {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  userId: string | null;
  userName: string | null;
  summary: string;
  createdAt: string;
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

// Cuma dirender kalau yang login SUPERADMIN (dicek di UsersPage) — mencatat
// aksi berisiko tinggi: perubahan role/status/password user, dan
// hapus/pembatalan transaksi keuangan (lihat model AuditLog di schema.prisma).
export default function AuditLogPanel() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/audit-logs');
      setLogs(res.data);
    } catch {
      // biarkan kosong kalau gagal, bukan blocker utama halaman
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) fetchLogs();
  }, [open, fetchLogs]);

  return (
    <div className="mb-4 rounded-xl border border-gray-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-3 text-left"
      >
        <span className="font-semibold text-gray-900">Audit Log — Aksi Berisiko Tinggi</span>
        <span className="text-xs text-gray-400">{open ? 'Sembunyikan' : 'Tampilkan'}</span>
      </button>

      {open && (
        <div className="border-t border-gray-100 p-5 pt-4">
          <p className="mb-3 text-xs text-gray-500">
            Perubahan role/status/password user, serta pembatalan/penghapusan transaksi keuangan
            (invoice, vendor bill, pengeluaran/pemasukan manual, aset tetap, saldo awal).
          </p>
          {loading ? (
            <div className="py-4 text-center text-sm text-gray-400">Memuat...</div>
          ) : logs.length === 0 ? (
            <div className="py-4 text-center text-sm text-gray-400">Belum ada catatan.</div>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white text-left text-xs text-gray-400">
                  <tr>
                    <th className="pb-2 pr-3 font-medium">Waktu</th>
                    <th className="pb-2 pr-3 font-medium">Oleh</th>
                    <th className="pb-2 font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap py-2 pr-3 align-top text-xs text-gray-400">
                        {fmtTime(l.createdAt)}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 align-top text-xs font-medium text-gray-600">
                        {l.userName ?? '—'}
                      </td>
                      <td className="py-2 text-gray-800">{l.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
