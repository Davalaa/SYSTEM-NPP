'use client';

import type { StockMovement } from '@/lib/types';

interface Props {
  movements: StockMovement[];
}

const typeLabel: Record<StockMovement['type'], { label: string; className: string }> = {
  IN: { label: 'Masuk', className: 'bg-green-100 text-green-700' },
  OUT: { label: 'Keluar', className: 'bg-red-100 text-red-700' },
  ADJUSTMENT: { label: 'Adjustment', className: 'bg-yellow-100 text-yellow-700' },
};

export default function StockMovementTable({ movements }: Props) {
  if (movements.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-10 text-center">
        <p className="text-sm text-gray-400">Belum ada riwayat pergerakan stok.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">Tanggal</th>
            <th className="px-4 py-3">Tipe</th>
            <th className="px-4 py-3">Produk</th>
            <th className="px-4 py-3">Gudang</th>
            <th className="px-4 py-3 text-right">Qty</th>
            <th className="px-4 py-3">Keterangan</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {movements.map((m) => {
            const { label, className } = typeLabel[m.type];

            return (
              <tr key={m.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-xs text-gray-500">
                  {new Date(m.createdAt).toLocaleString('id-ID')}
                </td>

                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
                  >
                    {label}
                  </span>
                </td>

                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{m.product.name}</p>
                  <p className="text-xs text-gray-400">{m.product.code}</p>
                </td>

                <td className="px-4 py-3 text-gray-600">{m.warehouse.name}</td>

                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {m.type === 'OUT' ? '-' : '+'}
                  {m.quantity.toLocaleString('id-ID')}
                </td>

                <td className="px-4 py-3 text-gray-500">{m.note ?? '-'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}