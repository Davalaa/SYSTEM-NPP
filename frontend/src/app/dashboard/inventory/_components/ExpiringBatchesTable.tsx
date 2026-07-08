'use client';

interface ExpiringBatch {
  id: string;
  kdItem: string;
  namaItem: string;
  category: string | null;
  jumlah: number;
  satuan: string;
  expiryDate: string | null;
  batchNumber: string | null;
  warehouseName: string;
  daysUntilExpiry: number | null;
  urgency: 'danger' | 'warning';
}

interface Props {
  batches: ExpiringBatch[];
}

function formatEd(date: string | null) {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export default function ExpiringBatchesTable({ batches }: Props) {
  if (batches.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">
          Tidak ada stok yang mendekati kadaluarsa dalam 12 bulan ke depan.
        </p>
      </div>
    );
  }

  const dangerCount = batches.filter((b) => b.urgency === 'danger').length;
  const warningCount = batches.filter((b) => b.urgency === 'warning').length;

  return (
    <div>
      <div className="mb-4 flex gap-3">
        {dangerCount > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
            <span>⚠️</span>
            <span>
              <span className="font-semibold">{dangerCount} batch</span> ED dalam ≤6 bulan — segera jual/retur
            </span>
          </div>
        )}
        {warningCount > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-yellow-50 px-4 py-2 text-sm text-yellow-700">
            <span>⚡</span>
            <span>
              <span className="font-semibold">{warningCount} batch</span> ED dalam 6-12 bulan — perlu diantisipasi
            </span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-4 py-3">Kd Item</th>
              <th className="px-4 py-3">Nama Item</th>
              <th className="px-4 py-3 text-right">Jumlah</th>
              <th className="px-4 py-3">Batch</th>
              <th className="px-4 py-3">Gudang</th>
              <th className="px-4 py-3">Tanggal ED</th>
              <th className="px-4 py-3 text-right">Sisa Hari</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {batches.map((b) => (
              <tr key={b.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-700">{b.kdItem}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{b.namaItem}</td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {b.jumlah} {b.satuan}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-gray-700">
                  {b.batchNumber ?? '-'}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">{b.warehouseName}</td>
                <td className="px-4 py-3 text-gray-700">{formatEd(b.expiryDate)}</td>
                <td className="px-4 py-3 text-right">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      b.urgency === 'danger'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-yellow-100 text-yellow-700'
                    }`}
                  >
                    {b.daysUntilExpiry !== null ? `${b.daysUntilExpiry} hari` : '-'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
