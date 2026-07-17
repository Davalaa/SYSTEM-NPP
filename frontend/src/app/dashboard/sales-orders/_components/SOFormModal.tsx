'use client';

import { useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import ItemLinesEditor, {
  emptyLine,
  lineTax,
  lineTotal,
  type LineItem,
  type StockBatchOption,
} from '@/components/ItemLinesEditor';
import type { Customer, Product, SalesOrder, Warehouse } from '@/lib/types';

interface Props {
  order?: SalesOrder | null; // isi = edit draft, kosong = buat baru
  onDone: () => void;
  onCancel: () => void;
}

const fmt = (n: number) =>
  n.toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });

// Catat form order dari rumah sakit sebagai sales order.
// Isinya boleh berbeda dari SPH karena RS menyesuaikan ketentuan mereka.
export default function SOFormModal({ order, onDone, onCancel }: Props) {
  const isEdit = Boolean(order);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [batchOptions, setBatchOptions] = useState<StockBatchOption[]>([]);
  const isFirstWarehouseEffect = useRef(true);

  const [customerId, setCustomerId] = useState(order?.customerId ?? '');
  const [warehouseId, setWarehouseId] = useState(order?.warehouseId ?? '');
  const [orderDate, setOrderDate] = useState(
    order?.orderDate
      ? new Date(order.orderDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0],
  );
  const [channel, setChannel] = useState<'REGULER' | 'INAPROC'>(
    (order?.channel as 'REGULER' | 'INAPROC') ?? 'REGULER',
  );
  const [note, setNote] = useState(order?.note ?? '');
  const [tax, setTax] = useState(order ? Number(order.tax ?? 0) : 0);
  const [discount, setDiscount] = useState(order ? Number(order.discount ?? 0) : 0);

  const [items, setItems] = useState<LineItem[]>(
    order && order.items.length > 0
      ? order.items.map((it) => ({
          productId: it.productId,
          quantity: String(it.quantity),
          unit: it.unit || it.product.unit || '',
          price: String(Number(it.price)),
          discount: String(Number(it.discount)),
          taxRate: String(Number(it.taxRate ?? 0)),
          expiryDate: it.expiryDate
            ? new Date(it.expiryDate).toISOString().split('T')[0]
            : '',
          batchNumber: it.batchNumber ?? '',
        }))
      : [emptyLine()],
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/customers'),
      api.get('/products'),
      api.get('/warehouses'),
    ]).then(([c, p, w]) => {
      setCustomers(c.data);
      setProducts(p.data);
      setWarehouses(w.data);
    });
  }, []);

  // ED & Batch mengikuti stok riil gudang terpilih (bukan input bebas)
  useEffect(() => {
    if (!warehouseId) {
      setBatchOptions([]);
      return;
    }
    api
      .get<StockBatchOption[]>('/inventory/stock-batches', {
        params: { warehouseId },
      })
      .then((res) => setBatchOptions(res.data));

    // Ganti gudang setelah load awal -> pilihan batch lama sudah tidak
    // relevan (beda gudang), reset supaya tidak menyisakan data salah.
    if (isFirstWarehouseEffect.current) {
      isFirstWarehouseEffect.current = false;
      return;
    }
    setItems((prev) =>
      prev.map((it) => ({ ...it, batchNumber: '', expiryDate: '' })),
    );
  }, [warehouseId]);

  const subtotal = items.reduce((s, it) => s + lineTotal(it), 0);
  const totalItemTax = items.reduce((s, it) => s + lineTax(it), 0);
  const afterDiscount = Math.max(0, subtotal - (Number(discount) || 0));
  const globalTaxAmount = afterDiscount * ((Number(tax) || 0) / 100);
  const grandTotal = afterDiscount + totalItemTax + globalTaxAmount;

  const handleSubmit = async () => {
    setError('');

    if (!customerId) return setError('Customer (rumah sakit) wajib dipilih');
    const validItems = items.filter((it) => it.productId);
    if (validItems.length === 0)
      return setError('Minimal satu item order harus diisi');

    const payload = {
      customerId,
      warehouseId: warehouseId || undefined,
      channel,
      orderDate: orderDate || undefined,
      note: note || undefined,
      tax: Number(tax) || 0,
      discount: Number(discount) || 0,
      items: validItems.map((it) => ({
        productId: it.productId,
        quantity: Number(it.quantity),
        unit: it.unit || undefined,
        price: Number(it.price) || 0,
        discount: Number(it.discount) || 0,
        taxRate: Number(it.taxRate) || 0,
        expiryDate: it.expiryDate || undefined,
        batchNumber: it.batchNumber || undefined,
      })),
    };

    setLoading(true);
    try {
      if (isEdit && order) {
        await api.patch(`/sales-orders/${order.id}`, payload);
      } else {
        await api.post('/sales-orders', payload);
      }
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[92vh] w-full max-w-7xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          {isEdit
            ? `Edit Sales Order ${order?.salesOrderNo}`
            : 'Catat Order Rumah Sakit (Sales Order)'}
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          Isi sesuai form order dari rumah sakit — boleh berbeda dari SPH.
          Kolom: Kd Item, Nama Item, Jumlah, Satuan, Harga, ED &amp; Batch,
          plus PPN per item untuk invoice.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Customer / Rumah Sakit *
            </label>
            <SearchableSelect
              options={customers.map((c) => ({
                value: c.id,
                label: `${c.code} — ${c.name}`,
              }))}
              value={customerId}
              onChange={setCustomerId}
              placeholder="Pilih customer..."
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Gudang Asal Stok
            </label>
            <SearchableSelect
              options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
              value={warehouseId}
              onChange={setWarehouseId}
              placeholder="Pilih gudang (opsional)..."
            />
            <p className="mt-1 text-[11px] text-gray-400">
              Pilih gudang supaya ED &amp; Batch bisa dipilih dari stok riil.
            </p>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Channel *
            </label>
            <select
              className="w-full rounded-md border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:ring-blue-500"
              value={channel}
              onChange={(e) => setChannel(e.target.value as 'REGULER' | 'INAPROC')}
            >
              <option value="REGULER">REGULER</option>
              <option value="INAPROC">INAPROC</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Tgl Order
            </label>
            <input
              type="date"
              title="Tanggal order"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                PPN Global (%)
              </label>
              <input
                type="number"
                min={0}
                value={tax}
                onChange={(e) => setTax(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Diskon Global
              </label>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700">
          Item Order *
        </label>
        <ItemLinesEditor
          items={items}
          onChange={setItems}
          products={products}
          defaultPriceField="sellingPrice"
          batchOptions={warehouseId ? batchOptions : undefined}
        />

        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="flex-1">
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
          <div className="w-72 rounded-lg bg-gray-50 p-3 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{fmt(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="mt-1 flex justify-between text-red-600">
                <span>Diskon Global</span>
                <span>- {fmt(discount)}</span>
              </div>
            )}
            {totalItemTax > 0 && (
              <div className="mt-1 flex justify-between text-blue-600">
                <span>PPN Item</span>
                <span>{fmt(totalItemTax)}</span>
              </div>
            )}
            {tax > 0 && (
              <div className="mt-1 flex justify-between text-gray-600">
                <span>PPN Global ({tax}%)</span>
                <span>{fmt(globalTaxAmount)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-semibold text-gray-900">
              <span>Grand Total</span>
              <span>{fmt(grandTotal)}</span>
            </div>
          </div>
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
            {loading
              ? 'Menyimpan...'
              : isEdit
                ? 'Simpan Perubahan'
                : 'Simpan Sales Order'}
          </button>
        </div>
      </div>
    </div>
  );
}