'use client';

import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { Customer, Product, Quotation } from '@/lib/types';
import SearchableSelect from '@/components/SearchableSelect';
import CurrencyInput from '@/components/CurrencyInput';
import { getUnitOptions, convertPrice } from '@/lib/unitConversion';

interface LineItem {
  productId: string;
  unit: string;
  quantity: number;
  price: number;
  discount: number;
  taxRate: number;
  /** Harga per satuan dasar — dipakai sebagai acuan konversi harga */
  basePricePerUnit: number;
  /** Cuma dipakai di UI untuk menentukan baris ini tampil di tabel mana — tidak dikirim ke backend */
  kind: 'STANDARD' | 'LINEN';
}

interface Props {
  initial?: Quotation | null;
  onSubmit: () => void;
  onCancel: () => void;
}

const emptyLine = (kind: 'STANDARD' | 'LINEN' = 'STANDARD'): LineItem => ({
  productId: '',
  unit: '',
  quantity: 1,
  price: 0,
  discount: 0,
  taxRate: 0,
  basePricePerUnit: 0,
  kind,
});

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function QuotationForm({ initial, onSubmit, onCancel }: Props) {
  const isEdit = !!initial;
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productMap, setProductMap] = useState<Record<string, Product>>({});

  const [form, setForm] = useState({
    customerId: initial?.customerId ?? '',
    recipientName: initial?.recipientName ?? '',
    subject: initial?.subject ?? '',
    quotationDate: initial?.quotationDate
      ? initial.quotationDate.split('T')[0]
      : new Date().toISOString().split('T')[0],
    validUntil: initial?.validUntil ? initial.validUntil.split('T')[0] : '',
    tax: initial ? Number(initial.tax) : 11,
    discount: initial ? Number(initial.discount) : 0,
    note: initial?.note ?? '',
    introText: initial?.introText ?? 'Bersama ini kami PT NUSA PHARMA PERSADA selaku Penyedia Produk Alat Kesehatan, Obat-Obatan, Linen, Gorden Rumah Sakit dan Jasa Kalibrasi Alat Kesehatan, ingin mengajukan penawaran harga untuk pemenuhan kebutuhan Bapak/Ibu. Terlampir penawaran harga produk dari kami :',
    offerConditions: initial?.offerConditions ?? '1. Harga sudah termasuk PPN 11%.\n2. Pembayaran melalui transfer bank sesuai rekening yang tercantum pada invoice.\n3. Seluruh harga yang tercantum dapat berubah sewaktu-waktu.',
  });

  const [items, setItems] = useState<LineItem[]>(
    initial && initial.items.length > 0
      ? initial.items.map((it) => ({
          productId: it.productId,
          unit: it.unit || '',
          quantity: it.quantity,
          price: Number(it.price),
          discount: Number(it.discount),
          taxRate: Number(it.taxRate),
          basePricePerUnit: Number(it.price),
          kind: (it.product?.category?.type === 'LINEN'
            ? 'LINEN'
            : 'STANDARD') as 'STANDARD' | 'LINEN',
        }))
      : [emptyLine()],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/customers'), api.get('/products')]).then(
      ([cRes, pRes]) => {
        setCustomers(cRes.data);
        setProducts(pRes.data);
        const map: Record<string, Product> = {};
        (pRes.data as Product[]).forEach((p) => { map[p.id] = p; });
        setProductMap(map);
      },
    );
  }, []);

  const customerOptions = customers.map((c) => ({
    value: c.id,
    label: `${c.code} — ${c.name}`,
  }));

  const productOptions = products.map((p) => ({
    value: p.id,
    label: `${p.code} — ${p.name}`,
  }));

  const linenProductOptions = products
    .filter((p) => p.category?.type === 'LINEN')
    .map((p) => ({
      value: p.id,
      label: `${p.code} — ${p.name}`,
    }));

  // Kalkulasi per baris
  const calcLine = (item: LineItem) => {
    const lineTotal = item.quantity * item.price * (1 - item.discount / 100);
    const taxAmount = lineTotal * (item.taxRate / 100);
    return { lineTotal, taxAmount };
  };

  // Item Linen ikut dihitung ke Subtotal/Grand Total juga (sama seperti item Obat) —
  // lihat quotations.service.ts calculateTotals().
  const subtotal = items.reduce((sum, item) => sum + calcLine(item).lineTotal, 0);
  const totalItemTax = items.reduce((sum, item) => sum + calcLine(item).taxAmount, 0);
  const afterDiscount = subtotal - form.discount;
  const globalTaxAmount = afterDiscount * (form.tax / 100);
  const grandTotal = afterDiscount + totalItemTax + globalTaxAmount;

  const setForm_ = (field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const setItem = (
    index: number,
    field: keyof LineItem,
    value: string | number,
  ) => {
    setItems((prev) => {
      const next = [...prev];
      const current = { ...next[index] };

      if (field === 'productId') {
        current.productId = String(value);
        const product = products.find((p) => p.id === value);
        const basePrice = Number(product?.sellingPrice ?? 0);
        current.basePricePerUnit = basePrice;
        current.price = basePrice;
        // Auto-isi satuan dasar produk
        if (product?.unit) {
          current.unit = product.unit;
        }
      } else if (field === 'unit') {
        const newUnit = String(value);
        const product = productMap[current.productId];
        const unitOpts = getUnitOptions(product);
        // Konversi harga dari satuan lama ke satuan baru
        const converted = convertPrice(unitOpts, current.basePricePerUnit, unitOpts.find(u => u.isBase)?.unitName ?? current.unit, newUnit);
        if (converted !== null) current.price = converted;
        current.unit = newUnit;
      } else if (field === 'quantity') {
        current.quantity = Number(value || 0);
      } else if (field === 'price') {
        current.price = Number(value || 0);
        // Ketika user edit manual harga, juga update basePricePerUnit agar
        // konversi berikutnya pakai harga yang sudah disesuaikan
        const product = productMap[current.productId];
        const unitOpts = getUnitOptions(product);
        const baseUnit = unitOpts.find(u => u.isBase)?.unitName ?? current.unit;
        const backToBase = convertPrice(unitOpts, Number(value || 0), current.unit, baseUnit);
        if (backToBase !== null) current.basePricePerUnit = backToBase;
      } else if (field === 'discount') {
        current.discount = Number(value || 0);
      } else if (field === 'taxRate') {
        current.taxRate = Number(value || 0);
      }

      next[index] = current;
      return next;
    });
  };

  const addLine = (kind: 'STANDARD' | 'LINEN' = 'STANDARD') => {
    setItems((prev) => [...prev, emptyLine(kind)]);
  };

  const removeLine = (index: number) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setError('');

    if (!form.customerId) {
      return setError('Customer wajib dipilih');
    }

    if (items.some((i) => !i.productId)) {
      return setError('Semua baris harus dipilih produknya');
    }

    if (items.some((i) => Number(i.quantity) <= 0)) {
      return setError('Jumlah harus lebih dari 0');
    }

    if (
      items.some(
        (i) => !Number.isFinite(Number(i.price)) || Number(i.price) < 0,
      )
    ) {
      return setError('Harga satuan harus berupa angka dan minimal 0');
    }

    const payload = {
      customerId: form.customerId,
      recipientName: form.recipientName || undefined,
      subject: form.subject || undefined,
      quotationDate: form.quotationDate || undefined,
      validUntil: form.validUntil || undefined,
      tax: Number(form.tax || 0),
      discount: Number(form.discount || 0),
      note: form.note || undefined,
      introText: form.introText || undefined,
      offerConditions: form.offerConditions || undefined,
      items: items.map((item) => ({
        productId: item.productId,
        unit: item.unit || '',
        quantity: Number(item.quantity),
        price: Number(item.price),
        discount: Number(item.discount || 0),
        taxRate: Number(item.taxRate || 0),
      })),
    };

    setLoading(true);

    try {
      if (isEdit && initial) {
        await api.patch(`/quotations/${initial.id}`, payload);
      } else {
        await api.post('/quotations', payload);
      }
      onSubmit();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 py-8">
      <div className="mx-4 w-full max-w-6xl rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-6 text-lg font-semibold text-gray-900">
          {isEdit ? `Edit Quotation ${initial?.quotationNo}` : 'Buat Quotation Baru'}
        </h3>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Header */}
        <div className="mb-6 grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Customer*
            </label>
            <SearchableSelect
              value={form.customerId}
              onChange={(val) => setForm_('customerId', val)}
              placeholder="-- Pilih Customer --"
              options={customerOptions}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Tanggal Surat
            </label>
            <input
              type="date"
              value={form.quotationDate}
              onChange={(e) => setForm_('quotationDate', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Berlaku Sampai
            </label>
            <input
              type="date"
              value={form.validUntil}
              onChange={(e) => setForm_('validUntil', e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kepada Yth (opsional)
            </label>
            <input
              type="text"
              value={form.recipientName}
              onChange={(e) => setForm_('recipientName', e.target.value)}
              placeholder="Default: Bapak/Ibu Pimpinan [Nama Customer]."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Perihal (opsional)
            </label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm_('subject', e.target.value)}
              placeholder="Default: Penawaran Harga Obat-Obatan"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Catatan
            </label>
            <input
              type="text"
              value={form.note}
              onChange={(e) => setForm_('note', e.target.value)}
              placeholder="Catatan tambahan (opsional)"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              PPN Global (%)
            </label>
            <input
              type="number"
              min={0}
              value={form.tax}
              onChange={(e) => setForm_('tax', Number(e.target.value))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Diskon Global (Rp)
            </label>
            <CurrencyInput
              value={form.discount}
              onChange={(v) => setForm_('discount', Number(v))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="col-span-2">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Teks Pengantar Surat
            </label>
            <textarea
              value={form.introText}
              onChange={(e) => setForm_('introText', e.target.value)}
              placeholder="Default: Bersama ini kami PT NUSA PHARMA PERSADA selaku Penyedia Produk Alat Kesehatan..."
              rows={2}
              className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="col-span-2">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Kondisi Penawaran
            </label>
            <textarea
              value={form.offerConditions}
              onChange={(e) => setForm_('offerConditions', e.target.value)}
              placeholder="1. Harga sudah termasuk PPN 11%..."
              rows={3}
              className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Line items — Produk standar */}
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-700">
              Item Produk
            </h4>
            <button
              onClick={() => addLine('STANDARD')}
              className="text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              + Tambah Baris
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                <tr>
                  <th className="w-52 px-3 py-2 text-left">Produk</th>
                  <th className="w-20 px-3 py-2 text-left">Satuan</th>
                  <th className="w-16 px-3 py-2 text-right">Qty</th>
                  <th className="w-32 px-3 py-2 text-right">Harga Satuan</th>
                  <th className="w-20 px-3 py-2 text-right">Diskon %</th>
                  <th className="w-20 px-3 py-2 text-right">PPN %</th>
                  <th className="w-24 px-3 py-2 text-right">PPN (Rp)</th>
                  <th className="w-32 px-3 py-2 text-right">Subtotal</th>
                  <th className="w-8 px-3 py-2"></th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {items.map((item, index) => {
                  if (item.kind !== 'STANDARD') return null;
                  const { lineTotal, taxAmount } = calcLine(item);

                  return (
                    <tr key={index}>
                      <td className="px-3 py-2">
                        <SearchableSelect
                          value={item.productId}
                          onChange={(val) =>
                            setItem(index, 'productId', val)
                          }
                          placeholder="-- Pilih --"
                          options={productOptions}
                        />
                      </td>

                      <td className="px-3 py-2">
                        {(() => {
                          const product = productMap[item.productId];
                          const unitOpts = getUnitOptions(product);
                          if (unitOpts.length <= 1) {
                            // Hanya 1 satuan — tampilkan input teks seperti semula
                            return (
                              <input
                                type="text"
                                value={item.unit}
                                onChange={(e) =>
                                  setItem(index, 'unit', e.target.value)
                                }
                                placeholder="Pcs"
                                className="w-full rounded border border-gray-300 px-2 py-1 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                              />
                            );
                          }
                          return (
                            <select
                              value={item.unit}
                              onChange={(e) =>
                                setItem(index, 'unit', e.target.value)
                              }
                              className="w-full rounded border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                            >
                              {unitOpts.map((opt) => (
                                <option key={opt.unitName} value={opt.unitName}>
                                  {opt.unitName}{opt.isBase ? ' (dasar)' : ''}
                                </option>
                              ))}
                            </select>
                          );
                        })()}
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            setItem(index, 'quantity', Number(e.target.value))
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-2">
                        <CurrencyInput
                          value={item.price}
                          onChange={(v) =>
                            setItem(index, 'price', Number(v))
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item.discount}
                          onChange={(e) =>
                            setItem(index, 'discount', Number(e.target.value))
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item.taxRate}
                          onChange={(e) =>
                            setItem(index, 'taxRate', Number(e.target.value))
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-2 text-right text-xs text-blue-600">
                        {formatRupiah(taxAmount)}
                      </td>

                      <td className="px-3 py-2 text-right font-medium text-gray-800">
                        {formatRupiah(lineTotal)}
                      </td>

                      <td className="px-3 py-2 text-center">
                        <button
                          onClick={() => removeLine(index)}
                          disabled={items.length === 1}
                          className="text-red-400 hover:text-red-600 disabled:opacity-30"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Line items — Linen */}
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-700">
              Item Linen
            </h4>
            <button
              onClick={() => addLine('LINEN')}
              className="text-sm font-medium text-emerald-600 hover:text-emerald-700"
            >
              + Tambah Item Linen
            </button>
          </div>

          {items.some((item) => item.kind === 'LINEN') && (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
                  <tr>
                    <th className="w-44 px-3 py-2 text-left">Produk</th>
                    <th className="w-20 px-3 py-2 text-left">Tipe Produk</th>
                    <th className="w-20 px-3 py-2 text-left">Material</th>
                    <th className="w-16 px-3 py-2 text-left">Ukuran</th>
                    <th className="w-16 px-3 py-2 text-left">Warna</th>
                    <th className="w-16 px-3 py-2 text-right">Qty</th>
                    <th className="w-28 px-3 py-2 text-right">Harga Satuan</th>
                    <th className="w-20 px-3 py-2 text-right">Diskon %</th>
                    <th className="w-20 px-3 py-2 text-right">PPN %</th>
                    <th className="w-28 px-3 py-2 text-right">Subtotal</th>
                    <th className="w-8 px-3 py-2"></th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {items.map((item, index) => {
                    if (item.kind !== 'LINEN') return null;
                    const product = productMap[item.productId];
                    const { lineTotal } = calcLine(item);

                    return (
                      <tr key={index}>
                        <td className="px-3 py-2">
                          <SearchableSelect
                            value={item.productId}
                            onChange={(val) =>
                              setItem(index, 'productId', val)
                            }
                            placeholder="-- Pilih Produk Linen --"
                            options={linenProductOptions}
                          />
                        </td>

                        <td className="px-3 py-2 text-gray-600">{product?.productType || '-'}</td>
                        <td className="px-3 py-2 text-gray-600">{product?.material || '-'}</td>
                        <td className="px-3 py-2 text-gray-600">{product?.size || '-'}</td>
                        <td className="px-3 py-2 text-gray-600">{product?.color || '-'}</td>

                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) =>
                              setItem(index, 'quantity', Number(e.target.value))
                            }
                            className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            value={item.price}
                            onChange={(e) =>
                              setItem(index, 'price', Number(e.target.value))
                            }
                            className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={item.discount}
                            onChange={(e) =>
                              setItem(index, 'discount', Number(e.target.value))
                            }
                            className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={item.taxRate}
                            onChange={(e) =>
                              setItem(index, 'taxRate', Number(e.target.value))
                            }
                            className="w-full rounded border border-gray-300 px-2 py-1 text-right text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        <td className="px-3 py-2 text-right font-medium text-gray-800">
                          {formatRupiah(lineTotal)}
                        </td>

                        <td className="px-3 py-2 text-center">
                          <button
                            onClick={() => removeLine(index)}
                            className="text-red-400 hover:text-red-600"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Ringkasan */}
        <div className="mb-6 flex justify-end">
          <div className="w-80 space-y-1 rounded-lg bg-gray-50 p-4 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{formatRupiah(subtotal)}</span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>Diskon Global</span>
              <span>- {formatRupiah(form.discount)}</span>
            </div>

            {totalItemTax > 0 && (
              <div className="flex justify-between text-blue-600">
                <span>PPN Item</span>
                <span>{formatRupiah(totalItemTax)}</span>
              </div>
            )}

            <div className="flex justify-between text-gray-600">
              <span>PPN Global {form.tax}%</span>
              <span>{formatRupiah(globalTaxAmount)}</span>
            </div>

            <div className="flex justify-between border-t border-gray-200 pt-1 font-semibold text-gray-900">
              <span>Grand Total</span>
              <span>{formatRupiah(grandTotal)}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3">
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
            {loading ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Quotation'}
          </button>
        </div>
      </div>
    </div>
  );
}