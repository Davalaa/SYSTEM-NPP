'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import type { PurchaseOrder, POReceivingProgress, Warehouse } from '@/lib/types';
import { convertPrice, convertQuantity, getUnitOptions } from '@/lib/unitConversion';

interface Props {
  po: PurchaseOrder;
  onDone: () => void;
  onCancel: () => void;
}

interface Row {
  purchaseOrderItemId: string;
  productName: string;
  unit: string; // satuan yang dipilih SEKARANG (default = satuan PO, bisa diganti)
  baseUnit: string;
  unitConversions: { unitName: string; conversionFactor: number; isBase: boolean }[];
  remainingQtyBase: number; // sisa dalam baseUnit — tidak berubah walau unit diganti
  quantity: string;
  price: string;
  discount: string;
  taxRate: string;
  expiryDate: string;
  batchNumber: string;
}

// getUnitOptions() cuma butuh unit + unitConversions — bikin objek minimal
// yang bentuknya cocok tanpa perlu Product utuh (id, code, dll tidak ada di
// payload receiving-progress).
const unitOptionsFor = (r: Pick<Row, 'baseUnit' | 'unitConversions'>) =>
  getUnitOptions({ unit: r.baseUnit, unitConversions: r.unitConversions } as any);

// Sisa dalam satuan yang SEDANG dipilih user (bisa beda dari satuan PO kalau
// vendor kirim dalam satuan lain) — fallback ke angka baseUnit kalau
// konversinya entah kenapa tidak bulat/tidak dikenal.
const remainingInSelectedUnit = (
  r: Pick<Row, 'baseUnit' | 'unitConversions' | 'remainingQtyBase' | 'unit'>,
) => convertQuantity(unitOptionsFor(r), r.remainingQtyBase, r.baseUnit, r.unit) ?? r.remainingQtyBase;

const fmt = (n: number) =>
  n.toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });

// Input faktur vendor untuk PO tertentu — sekaligus penerimaan barang.
// Baris dibatasi ke item PO (dengan sisa qty yang belum ditagih), karena
// satu PO bisa datang bertahap lewat beberapa faktur.
export default function CreateVendorBillModal({ po, onDone, onCancel }: Props) {
  const router = useRouter();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState('');
  const [vendorInvoiceNo, setVendorInvoiceNo] = useState('');
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [fullyBilledCount, setFullyBilledCount] = useState(0);

  const [loadingProgress, setLoadingProgress] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/warehouses'),
      api.get<POReceivingProgress>(`/purchase-orders/${po.id}/receiving-progress`),
    ]).then(([w, progress]) => {
      setWarehouses(w.data);
      const priceByItemId = new Map(po.items.map((i) => [i.id, i]));
      const withRemaining = progress.data.items.filter((i) => i.remainingQty > 0);
      setFullyBilledCount(progress.data.items.length - withRemaining.length);
      setRows(
        withRemaining.map((i) => {
          const poItem = priceByItemId.get(i.purchaseOrderItemId);
          const baseRow = {
            unit: i.unit,
            baseUnit: i.baseUnit,
            unitConversions: i.unitConversions,
            remainingQtyBase: i.remainingQty,
          };
          return {
            purchaseOrderItemId: i.purchaseOrderItemId,
            productName: i.productName,
            ...baseRow,
            quantity: String(remainingInSelectedUnit(baseRow)),
            price: String(poItem?.price ?? 0),
            discount: String(poItem?.discount ?? 0),
            taxRate: '0',
            expiryDate: '',
            batchNumber: '',
          };
        }),
      );
      setLoadingProgress(false);
    });
  }, [po.id, po.items]);

  const setRow = (index: number, patch: Partial<Row>) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  // Ganti satuan penerimaan (mis. vendor kirim lepasan "Strip" padahal PO-nya
  // "Box") — qty & harga yang sudah diisi ikut convert, sama seperti di form
  // Purchase Order, supaya subtotal tidak berubah drastis cuma karena ganti
  // satuan.
  const handleUnitChange = (index: number, newUnit: string) => {
    const row = rows[index];
    const options = unitOptionsFor(row);
    const convertedQty = convertQuantity(options, Number(row.quantity) || 0, row.unit, newUnit);
    const convertedPrice = convertPrice(options, Number(row.price) || 0, row.unit, newUnit);

    if (convertedQty === null) {
      alert(
        `Tidak bisa dikonversi dari "${row.unit}" ke "${newUnit}" secara bulat. Gunakan satuan yang lebih kecil.`,
      );
      return;
    }

    setRow(index, {
      unit: newUnit,
      quantity: String(convertedQty),
      ...(convertedPrice !== null ? { price: String(convertedPrice) } : {}),
    });
  };

  const lineTotal = (r: Row) => {
    const qty = Number(r.quantity) || 0;
    const price = Number(r.price) || 0;
    const disc = Number(r.discount) || 0;
    return qty * price * (1 - disc / 100);
  };
  const lineTax = (r: Row) => lineTotal(r) * ((Number(r.taxRate) || 0) / 100);

  const activeRows = rows.filter((r) => (Number(r.quantity) || 0) > 0);
  const subtotal = activeRows.reduce((s, r) => s + lineTotal(r), 0);
  const totalTax = activeRows.reduce((s, r) => s + lineTax(r), 0);
  const grandTotal = subtotal + totalTax;

  const handleSubmit = async () => {
    setError('');

    if (!warehouseId) return setError('Gudang penerima wajib dipilih');
    if (activeRows.length === 0)
      return setError('Minimal satu item dengan qty > 0 harus diisi');

    for (const r of activeRows) {
      const qty = Number(r.quantity) || 0;
      const remaining = remainingInSelectedUnit(r);
      if (qty > remaining) {
        return setError(
          `Qty ${r.productName} melebihi sisa yang belum ditagih (sisa: ${remaining} ${r.unit})`,
        );
      }
      if (!r.expiryDate) return setError(`ED wajib diisi untuk ${r.productName}`);
      if (!r.batchNumber.trim())
        return setError(`No. Batch wajib diisi untuk ${r.productName}`);
    }

    setLoading(true);
    try {
      await api.post(`/vendor-bills/from-purchase-order/${po.id}`, {
        warehouseId,
        vendorInvoiceNo: vendorInvoiceNo || undefined,
        billDate: billDate || undefined,
        dueDate: dueDate || undefined,
        note: note || undefined,
        items: activeRows.map((r) => ({
          purchaseOrderItemId: r.purchaseOrderItemId,
          quantity: Number(r.quantity),
          unit: r.unit,
          price: Number(r.price) || 0,
          discount: Number(r.discount) || 0,
          taxRate: Number(r.taxRate) || 0,
          expiryDate: r.expiryDate,
          batchNumber: r.batchNumber.trim(),
        })),
      });
      onDone();
      router.push('/dashboard/vendor-bills');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full rounded border border-gray-300 px-2 py-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[92vh] w-full max-w-7xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">Buat Vendor Bill</h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          Faktur dari PO {po.purchaseOrderNo} ({po.vendor.name}). Isi sesuai barang yang
          benar-benar dikirim vendor kali ini — boleh sebagian, sisanya bisa ditagih lewat
          faktur berikutnya.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <div className="mb-4 grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Gudang Penerima *
            </label>
            <SearchableSelect
              options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
              value={warehouseId}
              onChange={setWarehouseId}
              placeholder="Pilih gudang..."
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
              className={inputCls}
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
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Jatuh Tempo</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700">
          Item Faktur (sesuai barang yang dikirim) *
        </label>

        {loadingProgress ? (
          <div className="py-8 text-center text-sm text-gray-400">Memuat sisa item...</div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 py-8 text-center text-sm text-gray-400">
            Semua item PO ini sudah tertagih penuh.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
                <tr>
                  <th className="px-2 py-2 min-w-[180px]">Item</th>
                  <th className="px-2 py-2 w-28">Sisa</th>
                  <th className="px-2 py-2 w-28">Satuan Terima</th>
                  <th className="px-2 py-2 w-24">Qty Diterima</th>
                  <th className="px-2 py-2 w-28">Harga</th>
                  <th className="px-2 py-2 w-20">Disc %</th>
                  <th className="px-2 py-2 w-20">PPN %</th>
                  <th className="px-2 py-2 w-36">ED *</th>
                  <th className="px-2 py-2 w-32">Batch *</th>
                  <th className="px-2 py-2 w-28 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r, index) => (
                  <tr key={r.purchaseOrderItemId} className="align-top">
                    <td className="px-2 py-2 text-gray-900">{r.productName}</td>
                    <td className="px-2 py-2 font-medium text-gray-700 whitespace-nowrap">
                      {remainingInSelectedUnit(r)} <span className="text-gray-400">{r.unit}</span>
                    </td>
                    <td className="px-2 py-2">
                      <select
                        title="Satuan terima"
                        value={r.unit}
                        onChange={(e) => handleUnitChange(index, e.target.value)}
                        className={inputCls}
                      >
                        {unitOptionsFor(r).map((o) => (
                          <option key={o.unitName} value={o.unitName}>
                            {o.unitName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        title="Qty diterima"
                        min={0}
                        max={remainingInSelectedUnit(r)}
                        value={r.quantity}
                        onChange={(e) => setRow(index, { quantity: e.target.value })}
                        className={inputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        title="Harga"
                        min={0}
                        value={r.price}
                        onChange={(e) => setRow(index, { price: e.target.value })}
                        className={inputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        title="Diskon persen"
                        min={0}
                        max={100}
                        value={r.discount}
                        onChange={(e) => setRow(index, { discount: e.target.value })}
                        className={inputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        title="PPN persen"
                        min={0}
                        max={100}
                        value={r.taxRate}
                        onChange={(e) => setRow(index, { taxRate: e.target.value })}
                        className={inputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="date"
                        title="Tanggal kadaluarsa"
                        value={r.expiryDate}
                        onChange={(e) => setRow(index, { expiryDate: e.target.value })}
                        className={inputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="text"
                        value={r.batchNumber}
                        onChange={(e) => setRow(index, { batchNumber: e.target.value })}
                        placeholder="No batch"
                        className={inputCls}
                      />
                    </td>
                    <td className="px-2 py-2 text-right text-gray-900">
                      {fmt(lineTotal(r))}
                      {Number(r.taxRate) > 0 && (
                        <div className="text-[10px] text-gray-400">+PPN {fmt(lineTax(r))}</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {fullyBilledCount > 0 && (
          <p className="mt-2 text-xs text-gray-400">
            {fullyBilledCount} item lain di PO ini sudah tertagih penuh dan tidak ditampilkan.
          </p>
        )}

        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="flex-1">
            <label className="mb-1 block text-sm font-medium text-gray-700">Catatan</label>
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
            disabled={loading || loadingProgress || rows.length === 0}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Menyimpan...' : '📦 Simpan Faktur & Terima Barang'}
          </button>
        </div>
      </div>
    </div>
  );
}
