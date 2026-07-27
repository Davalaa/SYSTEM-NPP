'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getUser, canAccessModule, type AuthUser } from '@/lib/auth';

const menuItems = [
  {
    group: '1. Utama',
    items: [{ label: 'Dashboard', href: '/dashboard', icon: '◻', module: 'dashboard' }],
  },
  {
    group: '2. Master Data',
    items: [
      { label: 'Customer', href: '/dashboard/customers', icon: '👥', module: 'customers' },
      { label: 'Vendor', href: '/dashboard/vendors', icon: '🏭', module: 'vendors' },
      { label: 'Produk', href: '/dashboard/products', icon: '📦', module: 'products' },
      { label: 'Kategori', href: '/dashboard/product-categories', icon: '🏷️', module: 'product-categories' },
      { label: 'Gudang', href: '/dashboard/warehouses', icon: '🏬', module: 'warehouses' },
    ],
  },
  {
    group: '3. Penjualan',
    items: [
      { label: 'Quotation', href: '/dashboard/quotations', icon: '📋', module: 'quotations' },
      { label: 'Sales Order', href: '/dashboard/sales-orders', icon: '🧾', module: 'sales-orders' },
      { label: 'Invoice', href: '/dashboard/invoices', icon: '🧮', module: 'invoices' },
      { label: 'Payments', href: '/dashboard/payments', icon: '💳', module: 'payments' },
    ],
  },
  {
    group: '4. Pembelian',
    items: [
      { label: 'Surat OOT/Prekursor', href: '/dashboard/oot-orders', icon: '💊', module: 'oot-orders' },
      { label: 'Purchase Order', href: '/dashboard/purchase-orders', icon: '🛒', module: 'purchase-orders' },
      { label: 'Vendor Bills', href: '/dashboard/vendor-bills', icon: '📄', module: 'vendor-bills' },
      { label: 'Vendor Payments', href: '/dashboard/vendor-payments', icon: '💸', module: 'vendor-payments' },
      { label: 'Pricelist Vendor', href: '/dashboard/vendor-pricelists', icon: '💰', module: 'vendor-pricelists' },
    ],
  },
  {
    group: '5. Inventory',
    items: [{ label: 'Stok', href: '/dashboard/inventory', icon: '📊', module: 'inventory' }],
  },
  {
    group: 'DIVIDER',
    items: [],
  },
  {
    group: '6. Keuangan & Akuntansi',
    items: [
      { label: 'Bagan Akun (COA)',  href: '/dashboard/accounting/coa',       icon: '🗂️', module: 'accounting' },
      { label: 'Buku Besar & Jurnal',href: '/dashboard/accounting/journals',  icon: '📒', module: 'accounting' },
      { label: 'Kas & Bank',        href: '/dashboard/accounting/cash-bank', icon: '🏦', module: 'accounting' },
      { label: 'Penyetoran PPN',    href: '/dashboard/accounting/ppn-settlement', icon: '🧾', module: 'accounting' },
      { label: 'Kewajiban Pajak',   href: '/dashboard/accounting/tax-liability', icon: '📋', module: 'accounting' },
      { label: 'Saldo Awal',        href: '/dashboard/opening-balance',      icon: '🏁', module: 'opening-balance' },
      { label: 'Saldo Awal Saham',  href: '/dashboard/opening-balance-share', icon: '📈', module: 'opening-balance' },
      { label: 'Payroll / Gaji',    href: '/dashboard/payroll',              icon: '💼', module: 'payroll' },
      { label: 'Pengeluaran',       href: '/dashboard/manual-expenses',      icon: '🧾', module: 'manual-expenses' },
      { label: 'Pemasukan',         href: '/dashboard/manual-income',        icon: '💰', module: 'manual-income' },
      { label: 'Aset Tetap',        href: '/dashboard/fixed-assets',         icon: '🏢', module: 'fixed-assets' },
    ],
  },
  {
    group: '7. Laporan Keuangan Resmi',
    items: [
      { label: 'Neraca',             href: '/dashboard/reports/balance-sheet-formal', icon: '⚖️', module: 'reports' },
      { label: 'Laba Rugi',          href: '/dashboard/reports/profit-loss',   icon: '💹', module: 'reports' },
      { label: 'Arus Kas',           href: '/dashboard/reports/cash-flow',     icon: '🌊', module: 'reports' },
      { label: 'Perubahan Ekuitas',  href: '/dashboard/reports/equity',        icon: '🏛️', module: 'reports' },
      { label: 'Catatan Laporan Keuangan', href: '/dashboard/reports/financial-notes', icon: '📝', module: 'reports' },
    ],
  },
  {
    group: '8. Laporan Operasional',
    items: [
      { label: 'AR Aging',            href: '/dashboard/reports/ar-aging',      icon: '📉', module: 'reports' },
      { label: 'AP Aging',            href: '/dashboard/reports/ap-aging',      icon: '📈', module: 'reports' },
      { label: 'Tracking Barang',     href: '/dashboard/reports/tracking',      icon: '🔍', module: 'reports' },
      { label: 'Sales Detail',        href: '/dashboard/reports/sales-detail',  icon: '🧾', module: 'reports' },
      { label: 'Purchase Detail',     href: '/dashboard/reports/purchase-detail', icon: '📦', module: 'reports' },
    ],
  },
  {
    group: '9. Sistem & Admin',
    items: [
      { label: 'Approvals',             href: '/dashboard/approvals', icon: '✅', module: 'approvals' },
      { label: 'Users',                 href: '/dashboard/users', icon: '🔑', module: 'users' },
      { label: 'Pengaturan Perusahaan', href: '/dashboard/settings', icon: '⚙️', module: 'company-settings' },
      { label: 'Role & Hak Akses',      href: '/dashboard/settings/roles', icon: '🛡️', superadminOnly: true },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setUser(getUser());
  }, []);

  return (
    <aside className="flex h-screen w-60 flex-col bg-gray-900 text-white">
      <div className="border-b border-gray-700 px-6 py-5">
        <h1 className="text-lg font-bold tracking-wide">NPP System</h1>
        <p className="text-xs text-gray-400">Business Operating System</p>
      </div>

      {!mounted ? (
        <div className="flex-1 px-4 py-8 space-y-4">
          <div className="h-4 w-3/4 rounded bg-gray-800 animate-pulse" />
          <div className="h-4 w-1/2 rounded bg-gray-800 animate-pulse" />
          <div className="h-4 w-5/6 rounded bg-gray-800 animate-pulse" />
          <div className="h-4 w-2/3 rounded bg-gray-800 animate-pulse" />
        </div>
      ) : (
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {menuItems.map((group) => {
            const visibleItems = group.items.filter((item) => {
              if (!user) return false;
            if ('superadminOnly' in item && item.superadminOnly) {
              return user.role === 'SUPERADMIN';
            }
            if ('module' in item && item.module) {
              return canAccessModule(user, item.module);
            }
            return true;
          });

          if (group.group === 'DIVIDER') {
            return <div key="divider" className="border-t border-gray-700 my-2" />;
          }

          if (visibleItems.length === 0) return null;

          return (
            <div key={group.group}>
              <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                {group.group}
              </p>

              <ul className="space-y-0.5">
                {visibleItems.map((item) => {
                  const isActive = pathname === item.href;

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                        }`}
                      >
                        <span>{item.icon}</span>
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      )}

      <div className="border-t border-gray-700 px-4 py-4">
        <p className="text-sm font-medium text-white truncate">
          {mounted && user ? user.name : 'User'}
        </p>
        <p className="text-xs text-gray-400 truncate">
          {mounted && user ? user.role : '-'}
        </p>
      </div>
    </aside>
  );
}
