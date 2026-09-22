'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import CustomerForm from './_components/CustomerForm';
import CustomerTable from './_components/CustomerTable';
import ProspectForm from './_components/ProspectForm';
import ProspectTable from './_components/ProspectTable';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { Customer } from '@/lib/types';

interface Prospect {
  id: string;
  name: string;
  type: string;
  address?: string;
  city?: string;
  picName?: string;
  phone?: string;
  status: string;
  notes?: string;
}

export default function CustomersPage() {
  const [activeTab, setActiveTab] = useState<'aktif' | 'prospek'>('aktif');

  // Customer aktif
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [deleteCustomer, setDeleteCustomer] = useState<Customer | null>(null);
  const [deleteCustomerLoading, setDeleteCustomerLoading] = useState(false);
  const [deleteCustomerError, setDeleteCustomerError] = useState('');
  const [searchCustomer, setSearchCustomer] = useState('');

  // Prospek
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loadingProspects, setLoadingProspects] = useState(true);
  const [showProspectForm, setShowProspectForm] = useState(false);
  const [editProspect, setEditProspect] = useState<Prospect | null>(null);
  const [deleteProspect, setDeleteProspect] = useState<Prospect | null>(null);
  const [deleteProspectLoading, setDeleteProspectLoading] = useState(false);
  const [deleteProspectError, setDeleteProspectError] = useState('');
  const [searchProspect, setSearchProspect] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const fetchCustomers = useCallback(async () => {
    setLoadingCustomers(true);
    try {
      const res = await api.get('/customers');
      setCustomers(res.data);
    } finally {
      setLoadingCustomers(false);
    }
  }, []);

  const fetchProspects = useCallback(async () => {
    setLoadingProspects(true);
    try {
      const res = await api.get('/prospect-customers', {
        params: {
          search: searchProspect || undefined,
          type: filterType || undefined,
          status: filterStatus || undefined,
        },
      });
      setProspects(res.data);
    } finally {
      setLoadingProspects(false);
    }
  }, [searchProspect, filterType, filterStatus]);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);
  useEffect(() => { fetchProspects(); }, [fetchProspects]);

  const filteredCustomers = customers.filter((c) =>
    c.name.toLowerCase().includes(searchCustomer.toLowerCase()) ||
    (c.phone ?? '').toLowerCase().includes(searchCustomer.toLowerCase()) ||
    (c.email ?? '').toLowerCase().includes(searchCustomer.toLowerCase())
  );

  return (
    <div>
      <Header title="Customer" />

      <div className="p-6">
        {/* Tabs */}
        <div className="mb-6 flex gap-2 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('aktif')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'aktif'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Daftar Customer
          </button>
          <button
            onClick={() => setActiveTab('prospek')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'prospek'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            List Customer
          </button>
        </div>

        {/* Tab Daftar Customer */}
        {activeTab === 'aktif' && (
          <>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <input
                  type="text"
                  placeholder="Cari customer..."
                  value={searchCustomer}
                  onChange={(e) => setSearchCustomer(e.target.value)}
                  className="w-80 rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                <p className="text-sm text-gray-500">
                  Total: <span className="font-medium text-gray-800">{filteredCustomers.length}</span> customer
                </p>
              </div>
              <div className="flex items-center gap-2">
                <ExportButtons baseUrl="/customers" filename="daftar-customer" />
                <button
                  onClick={() => { setEditCustomer(null); setShowCustomerForm(true); }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  + Tambah Customer
                </button>
              </div>
            </div>

            {loadingCustomers ? (
              <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
            ) : (
              <CustomerTable customers={filteredCustomers} onEdit={(c) => { setEditCustomer(c); setShowCustomerForm(true); }} onDelete={setDeleteCustomer} />
            )}
          </>
        )}

        {/* Tab Prospek */}
        {activeTab === 'prospek' && (
          <>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-wrap">
                <input
                  type="text"
                  placeholder="Cari prospek..."
                  value={searchProspect}
                  onChange={(e) => setSearchProspect(e.target.value)}
                  className="w-64 rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Semua Tipe</option>
                  {['RS', 'DINKES', 'APOTEK', 'KLINIK', 'PUSKESMAS', 'LAINNYA'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Semua Status</option>
                  <option value="BELUM_DIHUBUNGI">Belum Dihubungi</option>
                  <option value="SUDAH_DIHUBUNGI">Sudah Dihubungi</option>
                  <option value="DEAL">Deal</option>
                  <option value="TIDAK_TERTARIK">Tidak Tertarik</option>
                </select>
                <p className="text-sm text-gray-500">
                  Total: <span className="font-medium text-gray-800">{prospects.length}</span> prospek
                </p>
              </div>
              <button
                onClick={() => { setEditProspect(null); setShowProspectForm(true); }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                + Tambah Prospek
              </button>
            </div>

            {loadingProspects ? (
              <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
            ) : (
              <ProspectTable
                prospects={prospects}
                onEdit={(p) => { setEditProspect(p); setShowProspectForm(true); }}
                onDelete={setDeleteProspect}
              />
            )}
          </>
        )}
      </div>

      {/* Modal Customer */}
      {showCustomerForm && (
        <CustomerForm
          initial={editCustomer}
          onSubmit={async (data) => {
            if (editCustomer) await api.put(`/customers/${editCustomer.id}`, data);
            else await api.post('/customers', data);
            setShowCustomerForm(false);
            setEditCustomer(null);
            fetchCustomers();
          }}
          onCancel={() => { setShowCustomerForm(false); setEditCustomer(null); }}
        />
      )}

      {/* Modal Prospek */}
      {showProspectForm && (
        <ProspectForm
          initial={editProspect}
          onSubmit={() => { setShowProspectForm(false); setEditProspect(null); fetchProspects(); }}
          onCancel={() => { setShowProspectForm(false); setEditProspect(null); }}
        />
      )}

      {/* Hapus Customer */}
      {deleteCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Hapus Customer</h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus <span className="font-medium">{deleteCustomer.name}</span>?
            </p>
            {deleteCustomerError && (
              <div className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{deleteCustomerError}</div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => { setDeleteCustomer(null); setDeleteCustomerError(''); }} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">Batal</button>
              <button
                onClick={async () => {
                  setDeleteCustomerLoading(true);
                  try {
                    await api.delete(`/customers/${deleteCustomer.id}`);
                    setDeleteCustomer(null);
                    fetchCustomers();
                  } catch (err: any) {
                    setDeleteCustomerError(err.response?.data?.message ?? 'Gagal menghapus');
                  } finally {
                    setDeleteCustomerLoading(false);
                  }
                }}
                disabled={deleteCustomerLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteCustomerLoading ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hapus Prospek */}
      {deleteProspect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Hapus Prospek</h3>
            <p className="mt-2 text-sm text-gray-600">
              Yakin ingin menghapus <span className="font-medium">{deleteProspect.name}</span>?
            </p>
            {deleteProspectError && (
              <div className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{deleteProspectError}</div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => { setDeleteProspect(null); setDeleteProspectError(''); }} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">Batal</button>
              <button
                onClick={async () => {
                  setDeleteProspectLoading(true);
                  try {
                    await api.delete(`/prospect-customers/${deleteProspect.id}`);
                    setDeleteProspect(null);
                    fetchProspects();
                  } catch (err: any) {
                    setDeleteProspectError(err.response?.data?.message ?? 'Gagal menghapus');
                  } finally {
                    setDeleteProspectLoading(false);
                  }
                }}
                disabled={deleteProspectLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteProspectLoading ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
