'use client';

import { useState } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import type { Product } from '@/lib/types';
import { convertPrice, convertQuantity, getUnitOptions } from '@/lib/unitConversion';

// Baris item seragam untuk faktur vendor, sales order, dan invoice:
// KD ITEM, NAMA ITEM, JUMLAH, SATUAN, HARGA, ED & BATCH, PPN per item.
export interface LineItem {
  productId: string;
  quantity: string;
  unit: string;
  price: string;
  discount: string;
  taxRate: string;
  expiryDate: string;
  batchNumber: string;
}

export const emptyLine = (): LineItem => ({
  productId: '',
  quantity: '1',
  unit: '',
  price: '',
  discount: '0',
  taxRate: '0',
  expiryDate: '',
  batchNumber: '',
});

export function lineTotal(item: LineItem): number {
  const qty = Number(item.quantity) || 0;
  const price = Number(item.price) || 0;
  const disc = Number(item.discount) || 0;
  return qty * price * (1 - disc / 100);
}

export function lineTax(item: LineItem): number {
  return lineTotal(item) * ((Number(item.taxRate) || 0) / 100);
}

const fmt = (n: number) =>
  n.toLocaleString('id-ID', { maximumFractionDigits: 0 });

// Batch riil yang tersedia di gudang terpilih, dipakai untuk mode picker.
export interface StockBatchOption {
  productId: string;
  batchNumber: string;
  expiryDate: string | null;
  jumlah: number; // sisa qty
}

interface Props {
  items: LineItem[];
  onChange: (items: LineItem[]) => void;
  products: Product[];
  defaultPriceField?: 'sellingPrice' | 'purchasePrice';
  // Kalau diisi: ED & Batch jadi dropdown pilih dari stok riil (bukan input
  // bebas). undefined = perilaku lama (input bebas), dipakai vendor bill.
  batchOptions?: StockBatchOption[];
  // PO tidak punya PPN/ED/Batch per baris (bukan dokumen penerimaan) —
  // sembunyikan kolomnya di form itu. Default true untuk SO/Vendor Bill.
  showTax?: boolean;
  showBatch?: boolean;
}

const MANUAL_BATCH = '__MANUAL__';

export default function ItemLinesEditor({
  items,
  onChange,
  products,
  defaultPriceField = 'sellingPrice',
  batchOptions,
  showTax = true,
  showBatch = true,
}: Props) {
  // Baris yang dipindah ke mode input manual (lewat opsi "Input manual"
  // di dropdown batch), dilacak per-index selama produk/gudang belum ganti.
  const [manualRows, setManualRows] = useState<Set<number>>(new Set());

  const productOptions = products.map((p) => ({
    value: p.id,
    label: `${p.code} — ${p.name}`,
  }));

  const setItem = (index: number, patch: Partial<LineItem>) => {
    onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const handleProductChange = (index: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    setItem(index, {
      productId,
      unit: product?.unit ?? '',
      price:
        product && !items[index].price
          ? String(Number(product[defaultPriceField]) || '')
          : items[index].price,
    });
  };

  const handleUnitChange = (index: number, newUnit: string) => {
    const item = items[index];
    const product = products.find((p) => p.id === item.productId);
    const options = getUnitOptions(product);
    const converted = convertQuantity(
      options,
      Number(item.quantity) || 0,
      item.unit,
      newUnit,
    );

    if (converted === null) {
      alert(
        `Tidak bisa dikonversi dari "${item.unit}" ke "${newUnit}" secara bulat. Gunakan satuan yang lebih kecil.`,
      );
      return;
    }

    // Harga per unit ikut menyesuaikan juga (kebalikan dari qty), supaya
    // subtotal tidak berubah drastis cuma karena ganti satuan.
    const convertedPrice = convertPrice(
      options,
      Number(item.price) || 0,
      item.unit,
      newUnit,
    );

    setItem(index, {
      unit: newUnit,
      quantity: String(converted),
      ...(convertedPrice !== null ? { price: String(convertedPrice) } : {}),
    });
  };

  const inputCls =
    'w-full rounded border border-gray-300 px-2 py-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none';

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
          <tr>
            <th className="px-2 py-2">No</th>
            <th className="px-2 py-2 min-w-[220px]">Item</th>
            <th className="px-2 py-2 w-20">Jumlah</th>
            <th className="px-2 py-2 w-24">Satuan</th>
            <th className="px-2 py-2 w-32">Harga</th>
            <th className="px-2 py-2 w-20">Disc %</th>
            {showTax && <th className="px-2 py-2 w-20">PPN %</th>}
            {showBatch && (
              <>
                <th className="px-2 py-2 w-36">ED</th>
                <th className="px-2 py-2 w-32">Batch</th>
              </>
            )}
            <th className="px-2 py-2 w-28 text-right">Subtotal</th>
            <th className="px-2 py-2 w-10"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {items.map((item, index) => (
            <tr key={index} className="align-top">
              <td className="px-2 py-2 text-gray-500">{index + 1}</td>
              <td className="px-2 py-2">
                <SearchableSelect
                  options={productOptions}
                  value={item.productId}
                  onChange={(v) => handleProductChange(index, v)}
                  placeholder="Pilih produk..."
                />
              </td>
              <td className="px-2 py-2">
                <input
                  type="number"
                  title="Jumlah"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => setItem(index, { quantity: e.target.value })}
                  className={inputCls}
                />
              </td>
              <td className="px-2 py-2">
                <select
                  title="Satuan"
                  value={item.unit}
                  onChange={(e) => handleUnitChange(index, e.target.value)}
                  disabled={!item.productId}
                  className={inputCls}
                >
                  {!item.unit && <option value="">-- pilih --</option>}
                  {getUnitOptions(
                    products.find((p) => p.id === item.productId),
                  ).map((o) => (
                    <option key={o.unitName} value={o.unitName}>
                      {o.unitName}
                    </option>
                  ))}
                </select>
              </td>
              <td className="px-2 py-2">
                <input
                  type="number"
                  title="Harga"
                  min={0}
                  value={item.price}
                  onChange={(e) => setItem(index, { price: e.target.value })}
                  className={inputCls}
                />
              </td>
              <td className="px-2 py-2">
                <input
                  type="number"
                  title="Diskon persen"
                  min={0}
                  max={100}
                  value={item.discount}
                  onChange={(e) => setItem(index, { discount: e.target.value })}
                  className={inputCls}
                />
              </td>
              {showTax && (
                <td className="px-2 py-2">
                  <input
                    type="number"
                    title="PPN persen"
                    min={0}
                    max={100}
                    value={item.taxRate}
                    onChange={(e) => setItem(index, { taxRate: e.target.value })}
                    className={inputCls}
                  />
                  {item.productId && (Number(item.taxRate) || 0) === 0 && (
                    <span className="mt-1 block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                      ⚠️ Bebas PPN (0%)
                    </span>
                 )}
                </td>
              )}
              {showBatch && (batchOptions && !manualRows.has(index) ? (
                <>
                  <td className="px-2 py-2 text-gray-600">
                    {item.expiryDate
                      ? new Date(item.expiryDate).toLocaleDateString('id-ID')
                      : '-'}
                  </td>
                  <td className="px-2 py-2">
                    {(() => {
                      const options = batchOptions.filter(
                        (b) => b.productId === item.productId,
                      );
                      return (
                        <select
                          title="Pilih batch"
                          value={item.batchNumber}
                          disabled={!item.productId}
                          onChange={(e) => {
                            if (e.target.value === MANUAL_BATCH) {
                              setManualRows((prev) => new Set(prev).add(index));
                              setItem(index, { batchNumber: '', expiryDate: '' });
                              return;
                            }
                            const picked = options.find(
                              (b) => b.batchNumber === e.target.value,
                            );
                            setItem(index, {
                              batchNumber: picked?.batchNumber ?? '',
                              expiryDate: picked?.expiryDate
                                ? picked.expiryDate.split('T')[0]
                                : '',
                            });
                          }}
                          className={inputCls}
                        >
                          <option value="">
                            {!item.productId
                              ? '-- pilih produk dulu --'
                              : options.length === 0
                                ? 'Tidak ada stok tersedia'
                                : '-- tanpa batch --'}
                          </option>
                          {options.map((b) => (
                            <option key={b.batchNumber} value={b.batchNumber}>
                              {b.batchNumber} — sisa {b.jumlah}
                              {b.expiryDate
                                ? ` — ED ${new Date(b.expiryDate).toLocaleDateString('id-ID')}`
                                : ' — tanpa ED'}
                            </option>
                          ))}
                          <option value={MANUAL_BATCH}>✏️ Input manual...</option>
                        </select>
                      );
                    })()}
                  </td>
                </>
              ) : batchOptions && manualRows.has(index) ? (
                <>
                  <td className="px-2 py-2">
                    <input
                      type="date"
                      title="Tanggal kadaluarsa"
                      value={item.expiryDate}
                      onChange={(e) =>
                        setItem(index, { expiryDate: e.target.value })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      title="No batch"
                      value={item.batchNumber}
                      onChange={(e) =>
                        setItem(index, { batchNumber: e.target.value })
                      }
                      placeholder="No batch"
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setManualRows((prev) => {
                          const next = new Set(prev);
                          next.delete(index);
                          return next;
                        });
                        setItem(index, { batchNumber: '', expiryDate: '' });
                      }}
                      className="mt-0.5 text-[10px] font-medium text-blue-600 hover:underline"
                    >
                      🔽 pilih dari stok
                    </button>
                  </td>
                </>
              ) : (
                <>
                  <td className="px-2 py-2">
                    <input
                      type="date"
                      title="Tanggal kadaluarsa"
                      value={item.expiryDate}
                      onChange={(e) =>
                        setItem(index, { expiryDate: e.target.value })
                      }
                      className={inputCls}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      value={item.batchNumber}
                      onChange={(e) =>
                        setItem(index, { batchNumber: e.target.value })
                      }
                      placeholder="No batch"
                      className={inputCls}
                    />
                  </td>
                </>
              ))}
              <td className="px-2 py-2 text-right text-gray-900">
                {fmt(lineTotal(item))}
                {showTax && Number(item.taxRate) > 0 && (
                  <div className="text-[10px] text-gray-400">
                    +PPN {fmt(lineTax(item))}
                  </div>
                )}
              </td>
              <td className="px-2 py-2 text-center">
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                  disabled={items.length === 1}
                  className="rounded px-1.5 py-0.5 text-xs text-red-500 hover:bg-red-50 disabled:opacity-30"
                  title="Hapus baris"
                >
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-t border-gray-100 bg-gray-50 px-3 py-2">
        <button
          type="button"
          onClick={() => onChange([...items, emptyLine()])}
          className="text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          + Tambah Baris
        </button>
      </div>
    </div>
  );
}
