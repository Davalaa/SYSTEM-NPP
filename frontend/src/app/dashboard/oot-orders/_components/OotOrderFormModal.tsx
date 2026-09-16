'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import type { Product, Vendor } from '@/lib/types';

interface Props {
  onDone: () => void;
  onCancel: () => void;
}

interface ItemRow {
  productId: string;
  namaObat: string;
  zatAktif: string;
  bentukSediaan: string;
  kekuatan: string;
  jumlah: string;
}

const emptyRow = (): ItemRow => ({
  productId: '',
  namaObat: '',
  zatAktif: '',
  bentukSediaan: '',
  kekuatan: '',
  jumlah: '',
});

// Preset jenis surat — bukan cuma OOT, "Lainnya" biar bisa isi bebas kalau
// suatu saat ada jenis surat regulasi lain lagi (Psikotropika, dll).
const DOC_PRESETS = [
  { code: 'OOT', title: 'SURAT PESANAN OBAT MENGANDUNG OBAT-OBAT TERTENTU' },
  { code: 'PREKURSOR', title: 'SURAT PESANAN PREKURSOR' },
  { code: '', title: '' }, // Lainnya — isi manual
] as const;

export default function OotOrderFormModal({ onDone, onCancel }: Props) {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [vendorId, setVendorId] = useState('');
  const [letterDate, setLetterDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [preset, setPreset] = useState<'OOT' | 'PREKURSOR' | 'LAINNYA'>('OOT');
  const [docCode, setDocCode] = useState<string>(DOC_PRESETS[0].code);
  const [docTitle, setDocTitle] = useState<string>(DOC_PRESETS[0].title);
  const [note, setNote] = useState('');
  const [introText, setIntroText] = useState('Mengajukan pesanan obat mengandung Obat-Obat Tertentu kepada :');
  const [items, setItems] = useState<ItemRow[]>([emptyRow()]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/vendors').then((res) => setVendors(res.data));
    api.get('/products').then((res) => setProducts(res.data));
  }, []);

  // Produk non-REGULAR ditaruh di atas supaya gampang ditemukan, tapi
  // produk REGULAR tetap boleh dipilih manual kalau perlu.
  const productOptions = [...products]
    .sort((a, b) =>
      a.regulatoryClass === b.regulatoryClass
        ? a.name.localeCompare(b.name)
        : a.regulatoryClass === 'REGULAR'
          ? 1
          : -1,
    )
    .map((p) => ({
      value: p.id,
      label: `${p.regulatoryClass !== 'REGULAR' ? `[${p.regulatoryClass}] ` : ''}${p.code} — ${p.name}`,
    }));

  const setItem = (index: number, patch: Partial<ItemRow>) => {
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, ...patch } : it)),
    );
  };

  const handleSelectProduct = (index: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) {
      setItem(index, { productId: '' });
      return;
    }
    setItem(index, {
      productId,
      namaObat: product.name,
      zatAktif: product.activeSubstance ?? '',
      bentukSediaan: product.dosageForm ?? '',
      kekuatan: product.strength ?? '',
    });
  };

  const addRow = () => setItems((prev) => [...prev, emptyRow()]);
  const removeRow = (index: number) =>
    setItems((prev) => prev.filter((_, i) => i !== index));

  const handlePresetChange = (value: 'OOT' | 'PREKURSOR' | 'LAINNYA') => {
    setPreset(value);
    if (value === 'OOT') {
      setDocCode(DOC_PRESETS[0].code);
      setDocTitle(DOC_PRESETS[0].title);
    } else if (value === 'PREKURSOR') {
      setDocCode(DOC_PRESETS[1].code);
      setDocTitle(DOC_PRESETS[1].title);
    }
    // LAINNYA: biarkan docCode/docTitle apa adanya, staff isi manual
  };

  const handleSubmit = async () => {
    setError('');

    if (!vendorId) return setError('Distributor wajib dipilih');
    if (!docCode.trim()) return setError('Kode surat wajib diisi');
    if (!docTitle.trim()) return setError('Judul dokumen wajib diisi');

    const validItems = items.filter(
      (it) => it.namaObat.trim() && it.jumlah,
    );
    if (validItems.length === 0)
      return setError('Minimal satu obat harus diisi');

    const payload = {
      vendorId,
      letterDate: letterDate || undefined,
      docCode: docCode.trim(),
      docTitle: docTitle.trim(),
      note: note || undefined,
      introText: introText || undefined,
      items: validItems.map((it) => ({
        productId: it.productId || undefined,
        namaObat: it.namaObat.trim(),
        zatAktif: it.zatAktif.trim(),
        bentukSediaan: it.bentukSediaan.trim(),
        kekuatan: it.kekuatan.trim(),
        jumlah: Number(it.jumlah),
      })),
    };

    setLoading(true);
    try {
      await api.post('/oot-orders', payload);
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          Buat Surat Pesanan Obat Regulasi Khusus
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          Untuk surat OOT, Prekursor, atau jenis surat regulasi sejenis lain ke distributor.
          Nomor surat digenerate otomatis per jenis dokumen.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-4 grid grid-cols-3 gap-3 rounded-lg border border-gray-100 bg-gray-50 p-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Jenis Surat
            </label>
            <select
              title="Jenis surat"
              value={preset}
              onChange={(e) => handlePresetChange(e.target.value as typeof preset)}
              className={inputCls}
            >
              <option value="OOT">OOT</option>
              <option value="PREKURSOR">Prekursor</option>
              <option value="LAINNYA">Lainnya (isi manual)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kode Surat *
            </label>
            <input
              type="text"
              value={docCode}
              onChange={(e) => setDocCode(e.target.value.toUpperCase())}
              placeholder="OOT"
              disabled={preset !== 'LAINNYA'}
              className={`${inputCls} disabled:bg-gray-100 disabled:text-gray-500`}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Judul Dokumen *
            </label>
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="SURAT PESANAN ..."
              disabled={preset !== 'LAINNYA'}
              className={`${inputCls} disabled:bg-gray-100 disabled:text-gray-500`}
            />
          </div>
          <p className="col-span-3 text-xs text-gray-400">
            Kode surat dipakai di nomor surat (mis. &quot;{docCode || 'KODE'}/NPP/001/VII/2026&quot;).
            Pilih &quot;Lainnya&quot; untuk isi manual kalau jenis suratnya bukan OOT/Prekursor.
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Distributor *
            </label>
            <SearchableSelect
              options={vendors.map((v) => ({
                value: v.id,
                label: `${v.code} — ${v.name}`,
              }))}
              value={vendorId}
              onChange={setVendorId}
              placeholder="Pilih distributor..."
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Tanggal Surat
            </label>
            <input
              type="date"
              title="Tanggal surat"
              value={letterDate}
              onChange={(e) => setLetterDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700">
          Obat/Prekursor yang Dipesan *
        </label>
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="w-48 px-2 py-2">Produk (opsional)</th>
                <th className="px-2 py-2">Nama Obat</th>
                <th className="px-2 py-2">Zat Aktif</th>
                <th className="px-2 py-2">Bentuk Sediaan</th>
                <th className="px-2 py-2">Kekuatan</th>
                <th className="w-24 px-2 py-2">Jumlah</th>
                <th className="w-10 px-2 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((item, index) => (
                <tr key={index}>
                  <td className="px-2 py-1.5">
                    <SearchableSelect
                      options={productOptions}
                      value={item.productId}
                      onChange={(v) => handleSelectProduct(index, v)}
                      placeholder="Pilih produk..."
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={item.namaObat}
                      onChange={(e) => setItem(index, { namaObat: e.target.value })}
                      placeholder="Ifarsyl Tablet"
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={item.zatAktif}
                      onChange={(e) => setItem(index, { zatAktif: e.target.value })}
                      placeholder="Dextromethorpan HBr"
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={item.bentukSediaan}
                      onChange={(e) => setItem(index, { bentukSediaan: e.target.value })}
                      placeholder="Box"
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={item.kekuatan}
                      onChange={(e) => setItem(index, { kekuatan: e.target.value })}
                      placeholder="Dextromethorpan HBr"
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      min={1}
                      value={item.jumlah}
                      onChange={(e) => setItem(index, { jumlah: e.target.value })}
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    {items.length > 1 && (
                      <button
                        onClick={() => removeRow(index)}
                        className="text-red-500 hover:text-red-700"
                        title="Hapus baris"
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
        <button
          onClick={addRow}
          className="mt-2 text-xs font-medium text-blue-600 hover:text-blue-700"
        >
          + Tambah Baris
        </button>

        <div className="mt-4">
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Catatan
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Catatan (opsional)"
            className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="mt-4">
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Teks Pengantar Surat
          </label>
          <textarea
            value={introText}
            onChange={(e) => setIntroText(e.target.value)}
            rows={2}
            placeholder="Default: Mengajukan pesanan obat mengandung Obat-Obat Tertentu kepada :"
            className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Batal
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Menyimpan...' : 'Simpan Surat'}
          </button>
        </div>
      </div>
    </div>
  );
}
