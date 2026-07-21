'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api from '@/lib/api';
import { getUser } from '@/lib/auth';

interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: Record<string, boolean> | null;
}

const MODULES: { key: string; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'customers', label: 'Customer' },
  { key: 'vendors', label: 'Vendor' },
  { key: 'product-categories', label: 'Kategori Produk' },
  { key: 'products', label: 'Produk' },
  { key: 'warehouses', label: 'Gudang' },
  { key: 'inventory', label: 'Inventory / Stok' },
  { key: 'quotations', label: 'Quotation (SPH)' },
  { key: 'sales-orders', label: 'Sales Order' },
  { key: 'invoices', label: 'Invoice' },
  { key: 'closeWithAdjustment', label: 'Tutup Invoice dengan Penyesuaian' },
  { key: 'payments', label: 'Payments' },
  { key: 'oot-orders', label: 'Surat OOT/Prekursor' },
  { key: 'purchase-orders', label: 'Purchase Order' },
  { key: 'vendor-bills', label: 'Vendor Bills' },
  { key: 'vendor-payments', label: 'Vendor Payments' },
  { key: 'vendor-pricelists', label: 'Pricelist Vendor' },
  { key: 'accounting', label: 'Akuntansi & Cashflow' },
  { key: 'opening-balance', label: 'Saldo Awal' },
  { key: 'payroll', label: 'Payroll / Gaji' },
  { key: 'manual-expenses', label: 'Pengeluaran' },
  { key: 'manual-income', label: 'Pemasukan' },
  { key: 'fixed-assets', label: 'Aset Tetap' },
  { key: 'reports', label: 'Laporan' },
  { key: 'approvals', label: 'Approvals' },
  { key: 'users', label: 'Users' },
  { key: 'company-settings', label: 'Pengaturan Perusahaan' },
];

export default function RolesPermissionsPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const currentUser = getUser();

  const fetchRoles = () => {
    setLoading(true);
    api
      .get('/users/roles')
      .then((res) => setRoles(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  const toggle = (roleId: string, moduleKey: string) => {
    setRoles((prev) =>
      prev.map((r) =>
        r.id === roleId
          ? {
              ...r,
              permissions: {
                ...(r.permissions ?? {}),
                [moduleKey]: !(r.permissions?.[moduleKey] === true),
              },
            }
          : r,
      ),
    );
  };

  const handleSave = async () => {
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await Promise.all(
        roles
          .filter((r) => r.name !== 'SUPERADMIN')
          .map((r) =>
            api.patch(`/users/roles/${r.id}/permissions`, {
              permissions: r.permissions ?? {},
            }),
          ),
      );
      setMessage('Hak akses berhasil disimpan.');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal menyimpan hak akses');
    } finally {
      setSaving(false);
    }
  };

  if (currentUser && currentUser.role !== 'SUPERADMIN') {
    return (
      <div>
        <Header title="Role & Hak Akses" />
        <div className="p-6 text-sm text-red-500">
          Hanya SUPERADMIN yang bisa mengakses halaman ini.
        </div>
      </div>
    );
  }

  return (
    <div>
      <Header title="Role & Hak Akses" />
      <div className="p-6">
        <p className="mb-4 text-sm text-gray-500">
          Atur modul apa saja yang bisa diakses tiap role. SUPERADMIN selalu
          memiliki akses penuh ke seluruh modul.
        </p>

        {message && (
          <div className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="sticky left-0 bg-gray-50 px-4 py-3">Modul</th>
                  {roles.map((r) => (
                    <th key={r.id} className="px-4 py-3 text-center whitespace-nowrap">
                      {r.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {MODULES.map((mod) => (
                  <tr key={mod.key} className="hover:bg-gray-50">
                    <td className="sticky left-0 bg-white px-4 py-2.5 font-medium text-gray-800">
                      {mod.label}
                    </td>
                    {roles.map((r) => {
                      const isSuperadmin = r.name === 'SUPERADMIN';
                      const checked = isSuperadmin || r.permissions?.[mod.key] === true;
                      return (
                        <td key={r.id} className="px-4 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isSuperadmin}
                            onChange={() => toggle(r.id, mod.key)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:opacity-40"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Hak Akses'}
          </button>
        </div>
      </div>
    </div>
  );
}
