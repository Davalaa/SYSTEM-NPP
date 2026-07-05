'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import ItemLinesEditor, {
  emptyLine,
  lineTax,
  lineTotal,
  type LineItem,
} from '@/components/ItemLinesEditor';
import type { Product, PurchaseRequest, Vendor, Warehouse } from '@/lib/types';

interface Props {
  onDone: () => void;
  onCancel: () => void;
}

const fmt = (n: number) =>
  n.toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });

// Input faktur vendor saat barang sampai di gudang NPP.
// Item diisi sesuai faktur yang datang (vendor bisa kirim sebagian dari PR).
// Saat disimpan: stok masuk per batch + hutang vendor tercatat.
export default function ReceiveVendorInvoiceModal({ onDone, onCancel }: Props) {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);

  const [vendorId, setVendorId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [purchaseRequestId, setPurchaseRequestId] = useState('');
  const [vendorInvoiceNo, setVendorInvoiceNo] = useState('');
  const [billDate, setBillDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<LineItem[]>([emptyLine()]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/vendors'),
      api.get('/warehouses'),
      api.get('/products'),
      api.get('/purchase-requests'),
    ]).then(([v, w, p, pr]) => {
      setVendors(v.data);
      setWarehouses(w.data);
      setProducts(p.data);
      setRequests(pr.data);
    });
  }, []);

  const subtotal = items.reduce((s, it) => s + lineTotal(it), 0);
  const totalTax = items.reduce((s, it) => s + lineTax(it), 0);
  const grandTotal = subtotal + totalTax;

  const handleSubmit = async () => {
    setError('');

    if (!vendorId) return setError('Vendor wajib dipilih');
    if (!warehouseId) return setError('Gudang penerima wajib dipilih');
    const validItems = items.filter((it) => it.productId);
    if (validItems.length === 0)
      return setError('Minimal satu item faktur harus diisi');

    setLoading(true);
    try {
      await api.post('/vendor-bills', {
        vendorId,
        warehouseId,
        purchaseRequestId: purchaseRequestId || undefined,
        vendorInvoiceNo: vendorInvoiceNo || undefined,
        billDate: billDate || undefined,
        dueDate: dueDate || undefined,
        note: note || undefined,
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
      });
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          Input Faktur Vendor (Penerimaan Barang)
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          Catat faktur dari vendor saat barang sampai di gudang. Stok akan
          bertambah sesuai item, ED &amp; batch di faktur. Pembayaran ke vendor
          berdasarkan faktur ini, bukan purchase request.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-4 grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Vendor *
            </label>
            <SearchableSelect
              options={vendors.map((v) => ({
                value: v.id,
                label: `${v.code} — ${v.name}`,
              }))}
              value={vendorId}
              onChange={setVendorId}
              placeholder="Pilih vendor..."
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Gudang Penerima *
            </label>
            <SearchableSelect
              options={warehouses.map((w) => ({
                value: w.id,
                label: w.name,
              }))}
              value={warehouseId}
              onChange={setWarehouseId}
              placeholder="Pilih gudang..."
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Referensi PR (opsional)
            </label>
            <SearchableSelect
              options={requests.map((r) => ({
                value: r.id,
                label: r.requestNo,
              }))}
              value={purchaseRequestId}
              onChange={setPurchaseRequestId}
              placeholder="Tanpa PR"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              No. Faktur Vendor
            </label>
            <input
              type="text"
              value={vendorInvoiceNo}
              onChange={(e) => setVendorInvoiceNo(e.target.value)}
              placeholder="No faktur dari vendor"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Tanggal Faktur
            </label>
            <input
              type="date"
              value={billDate}
              onChange={(e) => setBillDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Jatuh Tempo
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700">
          Item Faktur (sesuai barang yang dikirim vendor) *
        </label>
        <ItemLinesEditor
          items={items}
          onChange={setItems}
          products={products}
          defaultPriceField="purchasePrice"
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
          <div className="w-64 rounded-lg bg-gray-50 p-3 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{fmt(subtotal)}</span>
            </div>
            <div className="mt-1 flex justify-between text-gray-600">
              <span>PPN Item</span>
              <span>{fmt(totalTax)}</span>
            </div>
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
            {loading ? 'Menyimpan...' : '📦 Simpan Faktur & Terima Barang'}
          </button>
        </div>
      </div>
    </div>
  );
}
