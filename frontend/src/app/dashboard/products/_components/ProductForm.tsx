'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { Product, ProductCategory, ProductRegulatoryClass } from '@/lib/types';

interface Props {
  initial?: Product | null;
  /** Produk yang sudah ada — dipakai untuk saran Tipe Produk/Ukuran/Warna (autocomplete) */
  allProducts?: Product[];
  onSubmit: (data: Partial<Product>) => Promise<void>;
  onCancel: () => void;
}

// Material relatif terbatas jenisnya (berulang di seluruh katalog Linen/Gorden),
// jadi cocok jadi dropdown tetap — beda dari Tipe Produk/Ukuran/Warna yang variasinya
// terlalu banyak & spesifik per jenis produk untuk di-hardcode.
const LINEN_MATERIALS = [
  '65% PVC, 35% Fiberglass',
  'Acrylic',
  'Alumunium',
  'Alumunium Iron, Powder Coating',
  'Cotton',
  'Cotton & TC',
  'Cotton Flanel',
  'Cotton Kaos',
  'Cotton Motif',
  'Cotton Soil Release',
  'Cotton Soil Release + Water Repellent',
  'Cotton/CVC',
  'CVC',
  'Dacron',
  'Dacron + Oscar',
  'Drill',
  'Flanel',
  'High Twist',
  'Katun Kaus',
  'Microtex',
  'Oscar',
  'Oscar + Pasir Silikat',
  'Plastik',
  'Polyester',
  'PVC',
  'PVC Linning, Waterproof',
  'Ripstop/Drill',
  'Taipan Drill',
  'TC',
  'TC (Polyester 65%, Cotton 35%)',
  'TC Double Twill Carbon & WR',
  'TC Soil Release',
  'TC Soil Release & Cotton',
  'Tencel',
  'Tetoron Rayon (Plat)',
  'Tetoron Rayon (Plat) + Water Repellent',
  'TR Plat',
  'TR Twill (Polyester 65%, Cotton)',
  'TR Twill Antibacteri',
  'TR Twill Antibacteri + Water Repellent',
  'Wool',
];
const CUSTOM_MATERIAL = '__CUSTOM__';

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  return Array.from(new Set(values.filter((v): v is string => !!v))).sort();
}

export default function ProductForm({ initial, allProducts = [], onSubmit, onCancel }: Props) {
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    categoryId: '',
    unit: '',
    purchasePrice: 0,
    sellingPrice: 0,
    minimumStock: 0,
    regulatoryClass: 'REGULAR' as ProductRegulatoryClass,
    activeSubstance: '',
    dosageForm: '',
    strength: '',
    productType: '',
    material: '',
    size: '',
    color: '',
    tkdnPercent: 0,
    usageNote: '',
  });
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [customMaterial, setCustomMaterial] = useState(
    !!initial?.material && !LINEN_MATERIALS.includes(initial.material),
  );

  // Load daftar kategori saat form dibuka
  useEffect(() => {
    api.get('/product-categories').then((res) => setCategories(res.data));
  }, []);

  useEffect(() => {
    if (initial) {
      setForm({
        code: initial.code ?? '',
        name: initial.name ?? '',
        description: (initial as any).description ?? '',
        categoryId: initial.categoryId ?? '',
        unit: initial.unit ?? '',
        purchasePrice: Number(initial.purchasePrice ?? 0),
        sellingPrice: Number(initial.sellingPrice ?? 0),
        minimumStock: initial.minimumStock ?? 0,
        regulatoryClass: initial.regulatoryClass ?? 'REGULAR',
        activeSubstance: initial.activeSubstance ?? '',
        dosageForm: initial.dosageForm ?? '',
        strength: initial.strength ?? '',
        productType: initial.productType ?? '',
        material: initial.material ?? '',
        size: initial.size ?? '',
        color: initial.color ?? '',
        tkdnPercent: Number(initial.tkdnPercent ?? 0),
        usageNote: initial.usageNote ?? '',
      });
      setCustomMaterial(
        !!initial.material && !LINEN_MATERIALS.includes(initial.material),
      );
    }
  }, [initial]);

  const selectedCategory = categories.find((c) => c.id === form.categoryId);
  const isLinen = selectedCategory?.type === 'LINEN';

  // Saran autocomplete untuk Tipe Produk/Ukuran/Warna, diambil dari produk Linen
  // yang sudah ada — variasinya terlalu banyak & spesifik per jenis produk untuk
  // di-hardcode seperti daftar Material di atas.
  const linenProducts = allProducts.filter((p) => p.category?.type === 'LINEN');
  const productTypeSuggestions = uniqueSorted(linenProducts.map((p) => p.productType));
  const sizeSuggestions = uniqueSorted(linenProducts.map((p) => p.size));
  const colorSuggestions = uniqueSorted(linenProducts.map((p) => p.color));

  const set = (field: string, value: string | number) =>
    setForm((prev) => ({ ...prev, [field]: value }));

const handleSubmit = async () => {
  setError('');

  if (!form.code.trim()) return setError('Kode produk wajib diisi');
  if (!form.name.trim()) return setError('Nama produk wajib diisi');
  if (!form.unit.trim()) return setError('Satuan wajib diisi');
  if (!form.categoryId) return setError('Kategori wajib dipilih');

  setLoading(true);

  try {
    await onSubmit({
      ...form,
      purchasePrice: Number(form.purchasePrice || 0),
      sellingPrice: Number(form.sellingPrice || 0),
      minimumStock: Number(form.minimumStock || 0),
    });
  } catch (err: any) {
    const message = err.response?.data?.message;

    if (Array.isArray(message)) {
      setError(message.join(', '));
    } else {
      setError(message ?? 'Terjadi kesalahan');
    }
  } finally {
    setLoading(false);
  }
};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">
          {initial ? 'Edit Produk' : 'Tambah Produk'}
        </h3>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {/* Kode & Nama */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Kode Produk*
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => set('code', e.target.value)}
                placeholder="PRD-001"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Satuan*
              </label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => set('unit', e.target.value)}
                placeholder="pcs / box / lusin"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Nama Produk*
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Masker Medis 3 Ply"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kategori*
            </label>
            <select
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih Kategori --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Deskripsi
            </label>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Deskripsi produk (opsional)"
              rows={2}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Harga */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Harga Beli (Rp)
              </label>
              <input
                type="number"
                value={form.purchasePrice}
                onChange={(e) => set('purchasePrice', Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Harga Jual (Rp)
              </label>
              <input
                type="number"
                value={form.sellingPrice}
                onChange={(e) => set('sellingPrice', Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Margin otomatis */}
          {form.purchasePrice > 0 && form.sellingPrice > 0 && (
            <div className="rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-700">
              Margin:{' '}
              <span className="font-semibold">
                {(
                  ((form.sellingPrice - form.purchasePrice) /
                    form.purchasePrice) *
                  100
                ).toFixed(1)}
                %
              </span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Minimum Stok
            </label>
            <input
              type="number"
              value={form.minimumStock}
              onChange={(e) => set('minimumStock', Number(e.target.value))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>


          {!isLinen && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Klasifikasi Regulasi
                </label>
                <select
                  value={form.regulatoryClass}
                  onChange={(e) => set('regulatoryClass', e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="REGULAR">Reguler (tidak dibatasi)</option>
                  <option value="OOT">OOT (Obat-Obat Tertentu)</option>
                  <option value="PREKURSOR">Prekursor</option>
                </select>
              </div>

              {form.regulatoryClass !== 'REGULAR' && (
                <div className="space-y-3 rounded-lg bg-amber-50 p-3">
                  <p className="text-xs text-amber-700">
                    Data ini dipakai untuk auto-isi Surat Pesanan OOT/Prekursor.
                  </p>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Zat Aktif
                    </label>
                    <input
                      type="text"
                      value={form.activeSubstance}
                      onChange={(e) => set('activeSubstance', e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Bentuk Sediaan
                      </label>
                      <input
                        type="text"
                        value={form.dosageForm}
                        onChange={(e) => set('dosageForm', e.target.value)}
                        placeholder="Tablet / Kapsul / Sirup"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Kekuatan
                      </label>
                      <input
                        type="text"
                        value={form.strength}
                        onChange={(e) => set('strength', e.target.value)}
                        placeholder="500 mg"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {isLinen && (
            <div className="space-y-3 rounded-lg bg-emerald-50 p-3">
              <p className="text-xs text-emerald-700">
                Detail Produk Linen — dipakai untuk katalog & tampil di dokumen (SPH/SO/dll).
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Tipe Produk
                  </label>
                  <input
                    type="text"
                    list="productType-suggestions"
                    value={form.productType}
                    onChange={(e) => set('productType', e.target.value)}
                    placeholder="Standard / Overlapping / Water Repellent"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                  />
                  <datalist id="productType-suggestions">
                    {productTypeSuggestions.map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Material
                  </label>
                  <select
                    value={customMaterial ? CUSTOM_MATERIAL : form.material}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_MATERIAL) {
                        setCustomMaterial(true);
                        set('material', '');
                      } else {
                        setCustomMaterial(false);
                        set('material', e.target.value);
                      }
                    }}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">-- Pilih Material --</option>
                    {LINEN_MATERIALS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                    <option value={CUSTOM_MATERIAL}>Lainnya (isi manual)</option>
                  </select>
                  {customMaterial && (
                    <input
                      type="text"
                      value={form.material}
                      onChange={(e) => set('material', e.target.value)}
                      placeholder="Tulis material lain"
                      className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                    />
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Ukuran
                  </label>
                  <input
                    type="text"
                    list="size-suggestions"
                    value={form.size}
                    onChange={(e) => set('size', e.target.value)}
                    placeholder="Free Size / 40x60 cm"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                  />
                  <datalist id="size-suggestions">
                    {sizeSuggestions.map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Warna
                  </label>
                  <input
                    type="text"
                    list="color-suggestions"
                    value={form.color}
                    onChange={(e) => set('color', e.target.value)}
                    placeholder="Royal Green/Biru"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                  />
                  <datalist id="color-suggestions">
                    {colorSuggestions.map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Nilai TKDN (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.tkdnPercent}
                  onChange={(e) => set('tkdnPercent', Number(e.target.value))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Penggunaan
                </label>
                <textarea
                  value={form.usageNote}
                  onChange={(e) => set('usageNote', e.target.value)}
                  placeholder="Topi OK dengan Tali"
                  rows={2}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          )}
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
            {loading ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}