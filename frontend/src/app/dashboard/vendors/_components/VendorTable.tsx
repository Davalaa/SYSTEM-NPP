'use client';

import type { Vendor } from '@/lib/types';

interface Props {
  vendors: Vendor[];
  onEdit: (vendor: Vendor) => void;
  onDelete: (vendor: Vendor) => void;
}

export default function VendorTable({ vendors, onEdit, onDelete }: Props) {
  if (vendors.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada data vendor.</p>
        <p className="mt-1 text-sm text-gray-400">
          Klik &quot;Tambah Vendor&quot; untuk memulai.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">Kode</th>
            <th className="px-4 py-3">Nama</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Telepon</th>
            <th className="px-4 py-3">Alamat</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {vendors.map((v) => (
            <tr key={v.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-mono text-xs text-gray-600">{v.code}</td>
              <td className="px-4 py-3 font-medium text-gray-900">{v.name}</td>
              <td className="px-4 py-3 text-gray-500">{v.email ?? '-'}</td>
              <td className="px-4 py-3 text-gray-500">{v.phone ?? '-'}</td>
              <td className="px-4 py-3 text-gray-500 max-w-[220px] truncate">{v.address ?? '-'}</td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => onEdit(v)}
                    className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(v)}
                    className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Hapus
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}