'use client';

import type { VendorPricelist } from '@/lib/types';

interface Props {
  pricelist: VendorPricelist;
  onClose: () => void;
}

const fmt = (n: number | null) =>
  n == null
    ? '-'
    : new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(n);

export default function ItemsModal({ pricelist, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        className="flex w-full flex-col rounded-xl bg-white shadow-xl"
        style={{ maxWidth: 1000, maxHeight: '88vh' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Daftar Item Pricelist</h2>
            <p className="text-sm text-gray-500">
              {pricelist.vendor.name} — {pricelist.fileName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="ml-4 text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ✕
          </button>
        </div>

        {/* Table */}
        <div className="overflow-auto flex-1">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500 z-10">
              <tr>
                <th className="px-3 py-3 text-left w-6">#</th>
                <th className="px-3 py-3 text-left min-w-[160px]">Nama Produk</th>
                <th className="px-3 py-3 text-left min-w-[200px]">Komposisi</th>
                <th className="px-3 py-3 text-left">Kemasan</th>
                <th className="px-3 py-3 text-left">Sediaan</th>
                <th className="px-3 py-3 text-right">Harga Awal</th>
                <th className="px-3 py-3 text-right">HNA</th>
                <th className="px-3 py-3 text-right">HNA+PPN</th>
                <th className="px-3 py-3 text-right">HET</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pricelist.items.map((item, i) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-3 py-3 text-gray-400 text-xs">{i + 1}</td>
                  <td className="px-3 py-3 font-medium text-gray-900">{item.productName}</td>
                  <td className="px-3 py-3 text-gray-500 text-xs leading-relaxed max-w-[220px]">
                    {item.komposisi || '-'}
                  </td>
                  <td className="px-3 py-3 text-gray-600 whitespace-nowrap">{item.kemasan || '-'}</td>
                  <td className="px-3 py-3">
                    {item.sediaan ? (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                        {item.sediaan}
                      </span>
                    ) : '-'}
                  </td>
                  <td className="px-3 py-3 text-right text-gray-600">{fmt(item.hargaAwal)}</td>
                  <td className="px-3 py-3 text-right font-medium text-gray-900">{fmt(item.hna)}</td>
                  <td className="px-3 py-3 text-right text-gray-700">{fmt(item.hnaPpn)}</td>
                  <td className="px-3 py-3 text-right text-gray-700">{fmt(item.het)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-3 text-right text-xs text-gray-400">
          Total {pricelist.items.length} item
        </div>
      </div>
    </div>
  );
}
