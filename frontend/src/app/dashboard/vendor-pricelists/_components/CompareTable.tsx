'use client';

import type { PriceCompareItem } from '@/lib/types';

interface Props {
  results: PriceCompareItem[];
  search: string;
}

const fmt = (n: number | null) =>
  n == null
    ? '-'
    : new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(n);

function lowestOf(vendors: PriceCompareItem['vendors'], key: 'hna' | 'hnaPpn' | 'het') {
  const vals = vendors.map((v) => v[key]).filter((v): v is number => v != null);
  return vals.length ? Math.min(...vals) : null;
}

export default function CompareTable({ results, search }: Props) {
  if (results.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white py-20 text-center">
        <div className="text-4xl mb-3">🔍</div>
        <p className="text-sm font-medium text-gray-500">
          {search ? `Tidak ada produk ditemukan untuk "${search}"` : 'Masukkan nama produk, komposisi, atau sediaan untuk mencari'}
        </p>
        {!search && (
          <p className="text-xs text-gray-400 mt-1">Contoh: amoxicillin, kapsul, omeprazole</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500">
        Ditemukan <span className="font-semibold text-gray-800">{results.length}</span> produk
      </p>

      {results.map((item) => {
        const minHna   = lowestOf(item.vendors, 'hna');
        const minHnaPpn = lowestOf(item.vendors, 'hnaPpn');
        const minHet   = lowestOf(item.vendors, 'het');

        return (
          <div key={item.productName} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            {/* Product info header */}
            <div className="border-b bg-gradient-to-r from-blue-50 to-white px-5 py-3">
              <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900">{item.productName}</h3>
                  {item.komposisi && (
                    <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{item.komposisi}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {item.sediaan && (
                    <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                      {item.sediaan}
                    </span>
                  )}
                  {item.kemasan && (
                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-600">
                      {item.kemasan}
                    </span>
                  )}
                  <span className="rounded-full bg-white border border-gray-200 px-2.5 py-0.5 text-xs text-gray-500">
                    {item.vendors.length} vendor
                  </span>
                </div>
              </div>
            </div>

            {/* Price comparison table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs font-semibold text-gray-500 bg-gray-50/60">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Vendor</th>
                    <th className="px-4 py-2.5 text-right">Harga Awal</th>
                    <th className="px-4 py-2.5 text-right">HNA</th>
                    <th className="px-4 py-2.5 text-right">HNA+PPN</th>
                    <th className="px-4 py-2.5 text-right">HET</th>
                    <th className="px-4 py-2.5 text-left text-gray-400">Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {item.vendors.map((v) => {
                    const isCheapestHna = v.hna != null && v.hna === minHna;
                    return (
                      <tr
                        key={v.vendorId + v.pricelistId}
                        className={`hover:bg-gray-50 transition-colors ${isCheapestHna ? 'bg-green-50/40' : ''}`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {isCheapestHna && item.vendors.length > 1 && (
                              <span className="rounded-full bg-green-100 px-1.5 py-0.5 text-xs font-medium text-green-700">
                                Termurah
                              </span>
                            )}
                            <div>
                              <p className="font-medium text-gray-900">{v.vendorName}</p>
                              <p className="text-xs text-gray-400">{v.vendorCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-gray-500">{fmt(v.hargaAwal)}</td>
                        <td className="px-4 py-3 text-right">
                          <span className={`font-semibold ${isCheapestHna && item.vendors.length > 1 ? 'text-green-700' : 'text-gray-900'}`}>
                            {fmt(v.hna)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-gray-700">{fmt(v.hnaPpn)}</td>
                        <td className="px-4 py-3 text-right text-gray-700">{fmt(v.het)}</td>
                        <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">
                          {new Date(v.uploadedAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Summary row — tampil hanya jika lebih dari 1 vendor */}
            {item.vendors.length > 1 && (
              <div className="border-t bg-gray-50/60 px-4 py-2 flex flex-wrap gap-4 text-xs text-gray-500">
                {minHna   != null && <span>HNA terendah: <span className="font-semibold text-green-700">{fmt(minHna)}</span></span>}
                {minHnaPpn != null && <span>HNA+PPN terendah: <span className="font-semibold text-gray-800">{fmt(minHnaPpn)}</span></span>}
                {minHet   != null && <span>HET terendah: <span className="font-semibold text-gray-800">{fmt(minHet)}</span></span>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
