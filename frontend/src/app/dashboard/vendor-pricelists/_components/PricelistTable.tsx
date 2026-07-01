'use client';

import type { VendorPricelist } from '@/lib/types';

interface Props {
  pricelists: VendorPricelist[];
  onDelete: (p: VendorPricelist) => void;
  onViewItems: (p: VendorPricelist) => void;
}

export default function PricelistTable({ pricelists, onDelete, onViewItems }: Props) {
  if (pricelists.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-20 text-center">
        <div className="text-4xl mb-3">📋</div>
        <p className="text-sm text-gray-500">Belum ada pricelist yang diupload</p>
        <p className="text-xs text-gray-400 mt-1">Klik &quot;Upload Pricelist&quot; untuk menambahkan</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-4 py-3 text-left">Vendor</th>
            <th className="px-4 py-3 text-left">Nama File</th>
            <th className="px-4 py-3 text-left">Tipe</th>
            <th className="px-4 py-3 text-left">Jumlah Item</th>
            <th className="px-4 py-3 text-left">Catatan</th>
            <th className="px-4 py-3 text-left">Diupload Oleh</th>
            <th className="px-4 py-3 text-left">Tanggal</th>
            <th className="px-4 py-3 text-left">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {pricelists.map((p) => (
            <tr key={p.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3">
                <p className="font-medium text-gray-900">{p.vendor.name}</p>
                <p className="text-xs text-gray-400">{p.vendor.code}</p>
              </td>
              <td className="px-4 py-3 text-gray-700 max-w-[180px] truncate" title={p.fileName}>
                {p.fileName}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                    p.fileType === 'PDF'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-green-100 text-green-700'
                  }`}
                >
                  {p.fileType}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className="font-medium text-gray-900">
                  {p._count?.items ?? p.items?.length ?? 0}
                </span>
                <span className="text-gray-400 ml-1">item</span>
              </td>
              <td className="px-4 py-3 text-gray-500 max-w-[160px] truncate">
                {p.note || <span className="text-gray-300">-</span>}
              </td>
              <td className="px-4 py-3 text-gray-500 text-xs">
                {p.uploadedBy?.name || '-'}
              </td>
              <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                {new Date(p.uploadedAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </td>
              <td className="px-4 py-3">
                <div className="flex gap-2">
                  {p.fileType !== 'PDF' && (
                    <button
                      onClick={() => onViewItems(p)}
                      className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                    >
                      Lihat Item
                    </button>
                  )}
                  <button
                    onClick={() => onDelete(p)}
                    className="rounded px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50"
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
