'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import SearchableSelect from '@/components/SearchableSelect';
import api, { downloadPdf, downloadExcel } from '@/lib/api';
import type { Product } from '@/lib/types';

interface StockMovementRow {
  id: string;
  type: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number;
  unit: string | null;
  batchNumber: string | null;
  expiryDate: string | null;
  warehouseName: string;
  referenceNo: string | null;
  note: string | null;
  createdByName: string | null;
  createdAt: string;
}

interface TraceabilityResponse {
  product: { id: string; code: string; name: string; unit: string } | null;
  movements: StockMovementRow[];
}

interface SalesActivityRow {
  productId: string;
  code: string;
  name: string;
  category: string | null;
  lastSaleDate: string | null;
  totalQtyAllTime: number;
  totalQtySinceFrom: number;
  soldSinceFrom: boolean;
}

interface SalesActivityResponse {
  fromDate: string | null;
  totalProducts: number;
  notSoldSinceCount: number;
  rows: SalesActivityRow[];
}

function formatDateTime(iso: string | null) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(iso: string | null) {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

const typeConfig: Record<string, { label: string; className: string }> = {
  IN: { label: 'Masuk', className: 'bg-green-100 text-green-700' },
  OUT: { label: 'Keluar', className: 'bg-red-100 text-red-700' },
  ADJUSTMENT: { label: 'Penyesuaian', className: 'bg-gray-100 text-gray-600' },
};

export default function TrackingPage() {
  const [tab, setTab] = useState<'riwayat' | 'aktivitas'>('riwayat');

  // Tab 1: Riwayat Barang
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [traceability, setTraceability] = useState<TraceabilityResponse | null>(null);
  const [loadingTrace, setLoadingTrace] = useState(false);

  // Tab 2: Aktivitas Penjualan Produk
  const [fromDate, setFromDate] = useState('');
  const [activity, setActivity] = useState<SalesActivityResponse | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(false);

  const [exportingTrace, setExportingTrace] = useState<'pdf' | 'excel' | null>(null);
  const [exportingActivity, setExportingActivity] = useState<'pdf' | 'excel' | null>(null);

  useEffect(() => {
    api.get('/products').then((res) => setProducts(res.data));
  }, []);

  const fetchTraceability = async () => {
    if (!productId) return;
    setLoadingTrace(true);
    try {
      const res = await api.get('/reports/stock-traceability', {
        params: { productId, batchNumber: batchNumber || undefined },
      });
      setTraceability(res.data);
    } finally {
      setLoadingTrace(false);
    }
  };

  const fetchActivity = async () => {
    setLoadingActivity(true);
    try {
      const res = await api.get('/reports/product-sales-activity', {
        params: { fromDate: fromDate || undefined },
      });
      setActivity(res.data);
    } finally {
      setLoadingActivity(false);
    }
  };

  useEffect(() => {
    if (tab === 'aktivitas' && !activity) {
      fetchActivity();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleExportTrace = async (type: 'pdf' | 'excel') => {
    if (!productId) return;
    setExportingTrace(type);
    try {
      const params = new URLSearchParams({ productId });
      if (batchNumber) params.set('batchNumber', batchNumber);
      const url = `/reports/stock-traceability/${type}?${params.toString()}`;
      if (type === 'pdf') {
        await downloadPdf(url, 'riwayat-barang.pdf');
      } else {
        await downloadExcel(url, 'riwayat-barang.xlsx');
      }
    } catch {
      alert('Gagal mengunduh file');
    } finally {
      setExportingTrace(null);
    }
  };

  const handleExportActivity = async (type: 'pdf' | 'excel') => {
    setExportingActivity(type);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set('fromDate', fromDate);
      const url = `/reports/product-sales-activity/${type}?${params.toString()}`;
      if (type === 'pdf') {
        await downloadPdf(url, 'aktivitas-penjualan-produk.pdf');
      } else {
        await downloadExcel(url, 'aktivitas-penjualan-produk.xlsx');
      }
    } catch {
      alert('Gagal mengunduh file');
    } finally {
      setExportingActivity(null);
    }
  };

  const productOptions = products.map((p) => ({
    value: p.id,
    label: `${p.code} — ${p.name}`,
  }));

  return (
    <div>
      <Header title="Tracking Barang" />
      <div className="p-6">
        <div className="mb-4 flex gap-2">
          <button
            onClick={() => setTab('riwayat')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === 'riwayat' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            Riwayat Barang
          </button>
          <button
            onClick={() => setTab('aktivitas')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === 'aktivitas' ? 'bg-gray-900 text-white' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            Aktivitas Penjualan Produk
          </button>
        </div>

        {tab === 'riwayat' ? (
          <div>
            <div className="mb-4 flex items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
              <div className="w-80">
                <label className="mb-1 block text-sm font-medium text-gray-700">Produk*</label>
                <SearchableSelect
                  value={productId}
                  onChange={setProductId}
                  placeholder="-- Pilih Produk --"
                  options={productOptions}
                />
              </div>
              <div className="w-52">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  No. Batch (opsional)
                </label>
                <input
                  type="text"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder="Semua batch"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                onClick={fetchTraceability}
                disabled={!productId || loadingTrace}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {loadingTrace ? 'Mencari...' : 'Cari Riwayat'}
              </button>
              <div className="ml-auto flex gap-2">
                <button
                  onClick={() => handleExportTrace('pdf')}
                  disabled={!productId || exportingTrace !== null}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                >
                  {exportingTrace === 'pdf' ? 'Mengunduh...' : '📄 Export PDF'}
                </button>
                <button
                  onClick={() => handleExportTrace('excel')}
                  disabled={!productId || exportingTrace !== null}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                >
                  {exportingTrace === 'excel' ? 'Mengunduh...' : '📊 Export Excel'}
                </button>
              </div>
            </div>

            {traceability && (
              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                <div className="border-b border-gray-100 px-4 py-3">
                  <p className="text-sm font-semibold text-gray-800">
                    {traceability.product
                      ? `${traceability.product.code} — ${traceability.product.name}`
                      : 'Produk tidak ditemukan'}
                  </p>
                </div>
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Tipe</th>
                      <th className="px-4 py-3 text-right">Jumlah</th>
                      <th className="px-4 py-3">Gudang</th>
                      <th className="px-4 py-3">Batch</th>
                      <th className="px-4 py-3">No. Referensi</th>
                      <th className="px-4 py-3">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {traceability.movements.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                          Belum ada pergerakan stok untuk produk ini.
                        </td>
                      </tr>
                    ) : (
                      traceability.movements.map((m) => {
                        const cfg = typeConfig[m.type];
                        return (
                          <tr key={m.id} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-xs text-gray-500">
                              {formatDateTime(m.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${cfg.className}`}>
                                {cfg.label}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-gray-900">
                              {m.quantity} {m.unit ?? ''}
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-500">{m.warehouseName}</td>
                            <td className="px-4 py-3 font-mono text-xs text-gray-700">
                              {m.batchNumber ?? '-'}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-gray-700">
                              {m.referenceNo ?? '-'}
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-500">{m.note ?? '-'}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="mb-4 flex items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
              <div className="w-52">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Sejak Tanggal
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                onClick={fetchActivity}
                disabled={loadingActivity}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {loadingActivity ? 'Memuat...' : 'Terapkan'}
              </button>
              <div className="ml-auto flex items-center gap-3">
                {activity && (
                  <div className="rounded-lg bg-yellow-50 px-4 py-2 text-sm text-yellow-700">
                    <span className="font-semibold">{activity.notSoldSinceCount}</span> dari{' '}
                    <span className="font-semibold">{activity.totalProducts}</span> produk belum terjual
                    {activity.fromDate ? ` sejak ${formatDate(activity.fromDate)}` : ''}
                  </div>
                )}
                <button
                  onClick={() => handleExportActivity('pdf')}
                  disabled={exportingActivity !== null}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                >
                  {exportingActivity === 'pdf' ? 'Mengunduh...' : '📄 Export PDF'}
                </button>
                <button
                  onClick={() => handleExportActivity('excel')}
                  disabled={exportingActivity !== null}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                >
                  {exportingActivity === 'excel' ? 'Mengunduh...' : '📊 Export Excel'}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Produk</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Terakhir Terjual</th>
                    <th className="px-4 py-3 text-right">Qty Terjual (periode)</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {!activity || activity.rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                        {loadingActivity ? 'Memuat data...' : 'Tidak ada data.'}
                      </td>
                    </tr>
                  ) : (
                    activity.rows.map((r) => (
                      <tr key={r.productId} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs text-gray-700">{r.code}</td>
                        <td className="px-4 py-3 font-medium text-gray-900">{r.name}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">{r.category ?? '-'}</td>
                        <td className="px-4 py-3 text-gray-700">{formatDate(r.lastSaleDate)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-gray-900">
                          {r.totalQtySinceFrom}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                              r.soldSinceFrom
                                ? 'bg-green-100 text-green-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {r.soldSinceFrom ? 'Sudah Terjual' : 'Belum Terjual'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
