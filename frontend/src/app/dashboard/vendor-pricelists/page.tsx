'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import api from '@/lib/api';
import type { Vendor, VendorPricelist, PriceCompareItem } from '@/lib/types';
import UploadPricelistModal from './_components/UploadPricelistModal';
import PricelistTable from './_components/PricelistTable';
import ItemsModal from './_components/ItemsModal';
import CompareTable from './_components/CompareTable';
import SearchableSelect from '@/components/SearchableSelect';

type Tab = 'daftar' | 'compare';

export default function VendorPricelistsPage() {
  const [tab, setTab] = useState<Tab>('daftar');
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [pricelists, setPricelists] = useState<VendorPricelist[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [viewItems, setViewItems] = useState<VendorPricelist | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VendorPricelist | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [filterVendorId, setFilterVendorId] = useState('');

  // Compare
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [compareResults, setCompareResults] = useState<PriceCompareItem[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchVendors = useCallback(async () => {
    const res = await api.get('/vendors');
    setVendors(res.data);
  }, []);

  const fetchPricelists = useCallback(async () => {
    setLoading(true);
    try {
      const params = filterVendorId ? { vendorId: filterVendorId } : {};
      const res = await api.get('/vendor-pricelists', { params });
      setPricelists(res.data);
    } finally {
      setLoading(false);
    }
  }, [filterVendorId]);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  useEffect(() => {
    fetchPricelists();
  }, [fetchPricelists]);

  const handleSearch = useCallback(async (q: string) => {
    if (!q || q.trim().length < 2) {
      setCompareResults([]);
      return;
    }
    setCompareLoading(true);
    try {
      const res = await api.get('/vendor-pricelists/compare', { params: { search: q } });
      setCompareResults(res.data);
    } finally {
      setCompareLoading(false);
    }
  }, []);

  const handleSearchInput = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearchQuery(value);
      handleSearch(value);
    }, 400);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/vendor-pricelists/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchPricelists();
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleViewItems = async (p: VendorPricelist) => {
    // Fetch full pricelist with items if not already loaded
    if (!p.items || p.items.length === 0) {
      const res = await api.get(`/vendor-pricelists/${p.id}`);
      setViewItems(res.data);
    } else {
      setViewItems(p);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="border-b bg-white px-6 py-4">
        <h1 className="text-xl font-semibold text-gray-900">Pricelist Vendor</h1>
        <p className="text-sm text-gray-500 mt-0.5">Upload dan bandingkan harga produk antar vendor</p>
      </div>

      <div className="p-6">
        {/* Tabs */}
        <div className="mb-6 flex gap-1 rounded-lg bg-gray-100 p-1 w-fit">
          <button
            onClick={() => setTab('daftar')}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              tab === 'daftar'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Daftar Pricelist
          </button>
          <button
            onClick={() => setTab('compare')}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              tab === 'compare'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Bandingkan Harga
          </button>
        </div>

        {/* === TAB: DAFTAR === */}
        {tab === 'daftar' && (
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              {/* Filter by vendor */}
              <div className="w-64">
                <SearchableSelect
                  value={filterVendorId}
                  onChange={(val) => setFilterVendorId(val)}
                  placeholder="Semua Vendor"
                  options={vendors.map((v) => ({
                    value: v.id,
                    label: `${v.code} - ${v.name}`,
                  }))}
                />
              </div>

              <p className="text-sm text-gray-500">
                Total: <span className="font-medium text-gray-800">{pricelists.length}</span> pricelist
              </p>

              <div className="ml-auto">
                <button
                  onClick={() => setShowUpload(true)}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  + Upload Pricelist
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
            ) : (
              <PricelistTable
                pricelists={pricelists}
                onDelete={setDeleteTarget}
                onViewItems={handleViewItems}
              />
            )}
          </div>
        )}

        {/* === TAB: COMPARE === */}
        {tab === 'compare' && (
          <div>
            <div className="mb-6">
              <div className="relative max-w-lg">
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => handleSearchInput(e.target.value)}
                  placeholder="Cari nama atau kode produk... (min. 2 karakter)"
                  className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-4 text-sm font-medium text-gray-800 placeholder:text-gray-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              {searchInput.length > 0 && searchInput.length < 2 && (
                <p className="mt-1 text-xs text-gray-400">Ketik minimal 2 karakter</p>
              )}
            </div>

            {compareLoading ? (
              <div className="py-16 text-center text-sm text-gray-400">Mencari...</div>
            ) : (
              <CompareTable results={compareResults} search={searchQuery} />
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {showUpload && (
        <UploadPricelistModal
          vendors={vendors}
          onSuccess={() => { setShowUpload(false); fetchPricelists(); }}
          onCancel={() => setShowUpload(false)}
        />
      )}

      {viewItems && (
        <ItemsModal pricelist={viewItems} onClose={() => setViewItems(null)} />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Hapus Pricelist</h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus pricelist{' '}
              <span className="font-medium">{deleteTarget.fileName}</span> dari{' '}
              <span className="font-medium">{deleteTarget.vendor.name}</span>?
              Semua data item akan terhapus.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Batal
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleteLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteLoading ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
