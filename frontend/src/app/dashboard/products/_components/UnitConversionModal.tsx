'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { Product, ProductUnitConversion } from '@/lib/types';

interface Props {
  product: Product;
  onClose: () => void;
}

// Kelola satuan tambahan untuk sebuah produk (mis. 1 BOX = 10 KAPLET).
// Satuan dasar produk (Product.unit) selalu ada otomatis dengan faktor 1
// dan tidak bisa dihapus dari sini — ubah lewat form edit produk.
export default function UnitConversionModal({ product, onClose }: Props) {
  const [conversions, setConversions] = useState<ProductUnitConversion[]>(
    product.unitConversions ?? [],
  );
  const [unitName, setUnitName] = useState('');
  const [factor, setFactor] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Satuan dasar idealnya satuan terkecil yang tidak dipecah lagi (Pcs,
  // Tablet, Kaplet). Kalau nama satuan dasarnya masih gabungan (mis. "Box
  // (50 Pcs)"), tambah konversi di sini malah bikin bingung — sebaiknya
  // satuan dasarnya diubah dulu lewat Edit Produk.
  const looksCompound = /\(.*\d/.test(product.unit);

  const fetchConversions = async () => {
    const res = await api.get(`/products/${product.id}/unit-conversions`);
    setConversions(res.data);
  };

  useEffect(() => {
    fetchConversions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdd = async () => {
    setError('');
    if (!unitName.trim()) return setError('Nama satuan wajib diisi');
    const factorNum = Number(factor);
    if (!factorNum || factorNum <= 0)
      return setError('Faktor konversi wajib diisi dan lebih dari 0');

    setLoading(true);
    try {
      await api.post(`/products/${product.id}/unit-conversions`, {
        unitName: unitName.trim(),
        conversionFactor: factorNum,
      });
      setUnitName('');
      setFactor('');
      await fetchConversions();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (conversionId: string) => {
    setError('');
    try {
      await api.delete(
        `/products/${product.id}/unit-conversions/${conversionId}`,
      );
      await fetchConversions();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          Kelola Satuan — {product.name}
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          Satuan dasar produk ini adalah <strong>{product.unit}</strong> — semua
          stok gudang selalu dihitung dalam satuan ini. Tambahkan satuan lain
          di bawah kalau produk ini kadang dibeli/dijual dalam kelipatan
          tertentu (misal satuan dasarnya &quot;Kaplet&quot;, tambahkan
          &quot;Box&quot; dengan faktor 100 = 1 Box sama dengan 100 Kaplet).
        </p>

        {looksCompound && (
          <div className="mb-4 rounded-lg bg-yellow-50 px-4 py-3 text-xs text-yellow-800">
            ⚠ Nama satuan dasar produk ini masih berbentuk gabungan (&quot;
            {product.unit}&quot;), bukan satuan tunggal seperti Pcs/Tablet.
            Menambah satuan lain di sini bisa membingungkan. Sebaiknya ubah
            dulu satuan dasarnya lewat <strong>Edit Produk</strong> jadi
            satuan terkecil (mis. &quot;Pcs&quot;), baru daftarkan satuan
            besarnya (mis. &quot;Box&quot;) di sini.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-4 overflow-hidden rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2">Satuan</th>
                <th className="px-3 py-2 text-right">
                  Setara ({product.unit})
                </th>
                <th className="px-3 py-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {conversions.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2 text-gray-900">
                    {c.unitName}
                    {c.isBase && (
                      <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-600">
                        DASAR
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-600">
                    {Number(c.conversionFactor)}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {!c.isBase && (
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="rounded px-1.5 py-0.5 text-xs text-red-500 hover:bg-red-50"
                        title="Hapus satuan ini"
                      >
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Nama Satuan Baru
            </label>
            <input
              type="text"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder="Box"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="w-32">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              1 Satuan = ? {product.unit}
            </label>
            <input
              type="number"
              min={0}
              value={factor}
              onChange={(e) => setFactor(e.target.value)}
              placeholder="10"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            onClick={handleAdd}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            + Tambah
          </button>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
