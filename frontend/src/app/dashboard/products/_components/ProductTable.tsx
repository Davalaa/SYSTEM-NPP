'use client';

import type { Product } from '@/lib/types';

interface Props {
  products: Product[];
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onManageUnits: (product: Product) => void;
}

function formatRupiah(value: number | string) {
  const num = Number(value) || 0;
  // Format to standard Indonesian number format with dots (e.g. 72.500)
  // We can add 'Rp' prefix if needed, but user just asked for dots.
  return num.toLocaleString('id-ID', {
    maximumFractionDigits: 0,
  });
}

export default function ProductTable({
  products,
  onEdit,
  onDelete,
  onManageUnits,
}: Props) {
  if (products.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada data produk.</p>
        <p className="mt-1 text-sm text-gray-400">
          Klik &quot;Tambah Produk&quot; untuk memulai.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">Kode</th>
            <th className="px-4 py-3">Nama</th>
            <th className="px-4 py-3">Tipe Produk</th>
            <th className="px-4 py-3">Kategori</th>
            <th className="px-4 py-3">Satuan</th>
            <th className="px-4 py-3 text-right">Harga Beli</th>
            <th className="px-4 py-3 text-right">Harga Jual</th>
            <th className="px-4 py-3 text-right">Margin</th>
            <th className="px-4 py-3 text-right">Min. Stok</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {products.map((p) => {
            const margin =
              p.purchasePrice > 0
                ? (((p.sellingPrice - p.purchasePrice) / p.purchasePrice) * 100).toFixed(1)
                : '-';

            return (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-600">{p.code}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                <td className="px-4 py-3 text-gray-500">{p.productType || '-'}</td>
                <td className="px-4 py-3 text-gray-500">{p.category?.name ?? '-'}</td>
                <td className="px-4 py-3 text-gray-500">{p.unit}</td>
                <td className="px-4 py-3 text-right text-gray-700">
                  {formatRupiah(p.purchasePrice)}
                </td>
                <td className="px-4 py-3 text-right text-gray-700">
                  {formatRupiah(p.sellingPrice)}
                </td>
                <td className="px-4 py-3 text-right">
                  <span
                    className={`text-xs font-medium ${
                      Number(margin) >= 20
                        ? 'text-green-600'
                        : Number(margin) >= 10
                        ? 'text-yellow-600'
                        : 'text-red-600'
                    }`}
                  >
                    {margin !== '-' ? `${margin}%` : '-'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-gray-500">{p.minimumStock}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      p.isActive
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {p.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => onManageUnits(p)}
                      className="rounded px-2 py-1 text-xs font-medium text-purple-600 hover:bg-purple-50"
                    >
                      ⇄ Satuan
                    </button>
                    <button
                      onClick={() => onEdit(p)}
                      className="rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(p)}
                      className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Hapus
                    </button>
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