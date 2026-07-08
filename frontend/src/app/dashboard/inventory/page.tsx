'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import StockBalanceTable from './_components/StockBalanceTable';
import StockMovementTable from './_components/StockMovementTable';
import StockBatchTable from './_components/StockBatchTable';
import ExpiringBatchesTable from './_components/ExpiringBatchesTable';
import StockForm from './_components/StockForm';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { StockBalance, StockBatchRow, StockMovement } from '@/lib/types';

type StockFormType = 'IN' | 'OUT' | 'ADJUSTMENT';

interface ExpiringBatch {
  id: string;
  kdItem: string;
  namaItem: string;
  category: string | null;
  jumlah: number;
  satuan: string;
  expiryDate: string | null;
  batchNumber: string | null;
  warehouseName: string;
  daysUntilExpiry: number | null;
  urgency: 'danger' | 'warning';
}

export default function InventoryPage() {
  const [balances, setBalances] = useState<StockBalance[]>([]);
  const [batches, setBatches] = useState<StockBatchRow[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [expiringBatches, setExpiringBatches] = useState<ExpiringBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'balance' | 'batch' | 'movement' | 'expiring'>('balance');
  const [showForm, setShowForm] = useState<StockFormType | null>(null);
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, batRes, mRes, eRes] = await Promise.all([
        api.get('/inventory/stock-balances'),
        api.get('/inventory/stock-batches'),
        api.get('/inventory/stock-movements'),
        api.get('/inventory/expiring-batches'),
      ]);
      setBalances(bRes.data);
      setBatches(batRes.data);
      setMovements(mRes.data);
      setExpiringBatches(eRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleFormSubmit = () => {
    setShowForm(null);
    fetchData();
  };

  const lowStockCount = balances.filter(
    (b) => b.quantity <= b.product.minimumStock
  ).length;

  const q = search.trim().toLowerCase();
  const matches = (...values: (string | null | undefined)[]) =>
    q === '' || values.some((v) => (v ?? '').toLowerCase().includes(q));

  const filteredBalances = balances.filter((b) =>
    matches(b.product.name, b.product.code, b.warehouse.name)
  );
  const filteredBatches = batches.filter((b) =>
    matches(b.kdItem, b.namaItem, b.batchNumber, b.warehouseName)
  );
  const filteredMovements = movements.filter((m) =>
    matches(m.product.name, m.product.code, m.warehouse.name, m.note)
  );

  return (
    <div>
      <Header title="Inventory & Stok" />
      <div className="p-6">

        {/* Alert stok rendah */}
        {lowStockCount > 0 && (
          <div className="mb-4 flex items-center gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            <span className="text-lg">⚠️</span>
            <span>
              <span className="font-semibold">{lowStockCount} produk</span>{' '}
              memiliki stok di bawah batas minimum.
            </span>
          </div>
        )}

        {/* Tombol aksi */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('balance')}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === 'balance'
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              Saldo Stok
            </button>
            <button
              onClick={() => setActiveTab('batch')}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === 'batch'
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              Stok per Batch (ED)
            </button>
            <button
              onClick={() => setActiveTab('movement')}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === 'movement'
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              Riwayat Pergerakan
            </button>
            <button
              onClick={() => setActiveTab('expiring')}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === 'expiring'
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              ⚠️ Mendekati ED{expiringBatches.length > 0 ? ` (${expiringBatches.length})` : ''}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Cari produk, kode, gudang, batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none"
            />
            <ExportButtons baseUrl="/inventory" filename="saldo-stok" />
            <button
              onClick={() => setShowForm('IN')}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              + Stock In
            </button>
            <button
              onClick={() => setShowForm('OUT')}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              − Stock Out
            </button>
            <button
              onClick={() => setShowForm('ADJUSTMENT')}
              className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-600"
            >
              ⚖ Adjustment
            </button>
          </div>
        </div>

        {/* Konten tab */}
        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : activeTab === 'balance' ? (
          <StockBalanceTable balances={filteredBalances} />
        ) : activeTab === 'batch' ? (
          <StockBatchTable batches={filteredBatches} />
        ) : activeTab === 'expiring' ? (
          <ExpiringBatchesTable batches={expiringBatches} />
        ) : (
          <StockMovementTable movements={filteredMovements} />
        )}
      </div>

      {/* Modal form */}
      {showForm && (
        <StockForm
          type={showForm}
          onSubmit={handleFormSubmit}
          onCancel={() => setShowForm(null)}
        />
      )}
    </div>
  );
}