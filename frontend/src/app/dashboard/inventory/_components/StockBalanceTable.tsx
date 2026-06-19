'use client';

import type { StockBalance } from '@/lib/types';

interface Props {
  balances: StockBalance[];
}

export default function StockBalanceTable({ balances }: Props) {
  if (balances.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada data stok.</p>
        <p className="mt-1 text-sm text-gray-400">
          Lakukan Stock In untuk mulai mencatat stok.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">Produk</th>
            <th className="px-4 py-3">Gudang</th>
            <th className="px-4 py-3 text-right">Stok</th>
            <th className="px-4 py-3 text-right">Min. Stok</th>
            <th className="px-4 py-3">Status Stok</th>
            <th className="px-4 py-3">Update Terakhir</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {balances.map((b) => {
            const isLow = b.quantity <= b.product.minimumStock;
            return (
              <tr key={b.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{b.product.name}</p>
                  <p className="text-xs text-gray-400">{b.product.code}</p>
                </td>
                <td className="px-4 py-3 text-gray-600">{b.warehouse.name}</td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {b.quantity.toLocaleString('id-ID')}{' '}
                  <span className="text-xs font-normal text-gray-400">
                    {b.product.unit}
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-gray-500">
                  {b.product.minimumStock.toLocaleString('id-ID')}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      isLow
                        ? 'bg-red-100 text-red-700'
                        : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {isLow ? '⚠ Stok Rendah' : '✓ Aman'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-400">
                  {new Date(b.updatedAt).toLocaleString('id-ID')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}