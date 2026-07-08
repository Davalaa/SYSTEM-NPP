'use client';

import type { StockBatchRow } from '@/lib/types';

interface Props {
  batches: StockBatchRow[];
}

const fmt = (n: number) =>
  Number(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });

// Format ED sebagai bulan/tahun (standar farmasi)
function formatEd(date: string | null) {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    month: '2-digit',
    year: 'numeric',
  });
}

// ED dalam 6 bulan = mendesak (merah), dalam 12 bulan = perlu diantisipasi (kuning)
function expiryUrgency(date: string | null): 'danger' | 'warning' | null {
  if (!date) return null;
  const target = new Date(date);
  const sixMonths = new Date();
  sixMonths.setMonth(sixMonths.getMonth() + 6);
  const twelveMonths = new Date();
  twelveMonths.setMonth(twelveMonths.getMonth() + 12);

  if (target <= sixMonths) return 'danger';
  if (target <= twelveMonths) return 'warning';
  return null;
}

export default function StockBatchTable({ batches }: Props) {
  if (batches.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada stok per batch.</p>
        <p className="mt-1 text-sm text-gray-400">
          Stok batch tercatat otomatis saat input faktur vendor atau stock in
          dengan nomor batch.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No</th>
            <th className="px-4 py-3">Kd Item</th>
            <th className="px-4 py-3">Nama Item</th>
            <th className="px-4 py-3 text-right">Jumlah</th>
            <th className="px-4 py-3">Satuan</th>
            <th className="px-4 py-3 text-right">Harga</th>
            <th className="px-4 py-3">ED</th>
            <th className="px-4 py-3">Batch</th>
            <th className="px-4 py-3">Gudang</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {batches.map((b) => {
            const urgency = expiryUrgency(b.expiryDate);
            return (
            <tr key={b.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-gray-500">{b.no}</td>
              <td className="px-4 py-3 font-mono text-xs text-gray-700">
                {b.kdItem}
              </td>
              <td className="px-4 py-3 font-medium text-gray-900">
                {b.namaItem}
              </td>
              <td className="px-4 py-3 text-right font-semibold text-gray-900">
                {b.jumlah}
              </td>
              <td className="px-4 py-3 text-gray-600">{b.satuan || '-'}</td>
              <td className="px-4 py-3 text-right text-gray-700">
                {Number(b.harga) > 0 ? `Rp ${fmt(Number(b.harga))}` : '-'}
              </td>
              <td className="px-4 py-3">
                <span
                  className={
                    urgency === 'danger'
                      ? 'font-medium text-red-600'
                      : urgency === 'warning'
                        ? 'font-medium text-yellow-600'
                        : 'text-gray-600'
                  }
                >
                  {formatEd(b.expiryDate)}
                  {urgency === 'danger' && ' ⚠'}
                  {urgency === 'warning' && ' ⚡'}
                </span>
              </td>
              <td className="px-4 py-3 font-mono text-xs text-gray-700">
                {b.batchNumber}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {b.warehouseName}
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
