'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getUser } from '@/lib/auth';

const menuItems = [
  {
    group: 'Utama',
    items: [{ label: 'Dashboard', href: '/dashboard', icon: '◻' }],
  },
  {
    group: 'Master Data',
    items: [
      { label: 'Customer', href: '/dashboard/customers', icon: '👥' },
      { label: 'Vendor', href: '/dashboard/vendors', icon: '🏭' },
      { label: 'Produk', href: '/dashboard/products', icon: '📦' },
      { label: 'Kategori', href: '/dashboard/product-categories', icon: '🏷️' },
      { label: 'Gudang', href: '/dashboard/warehouses', icon: '🏬' },
    ],
  },
  {
    group: 'Penjualan',
    items: [
      { label: 'Quotation', href: '/dashboard/quotations', icon: '📋' },
      { label: 'Sales Order', href: '/dashboard/sales-orders', icon: '🧾' },
      { label: 'Invoice', href: '/dashboard/invoices', icon: '🧮' },
      { label: 'Payments', href: '/dashboard/payments', icon: '💳' },
    ],
  },
  {
    group: 'Pembelian',
    items: [
      { label: 'Purchase Request', href: '/dashboard/purchase-requests', icon: '📝' },
      { label: 'Purchase Order', href: '/dashboard/purchase-orders', icon: '🛒' },
      { label: 'Vendor Bills', href: '/dashboard/vendor-bills', icon: '📄' },
      { label: 'Vendor Payments', href: '/dashboard/vendor-payments', icon: '💸' },
      { label: 'Pricelist Vendor', href: '/dashboard/vendor-pricelists', icon: '💰' },
    ],
  },
  {
    group: 'Inventory',
    items: [{ label: 'Stok', href: '/dashboard/inventory', icon: '📊' }],
  },
  {
    group: 'Keuangan & Akuntansi',
    items: [
      { label: 'Cashflow',         href: '/dashboard/cashflow',        icon: '📈' },
      { label: 'Jurnal Otomatis',  href: '/dashboard/accounting',      icon: '📒' },
      { label: 'Payroll / Gaji',   href: '/dashboard/payroll',         icon: '💼' },
      { label: 'Pengeluaran',      href: '/dashboard/manual-expenses', icon: '🧾' },
    ],
  },
  {
    group: 'Laporan',
    items: [
      { label: 'AR Aging (Piutang)',    href: '/dashboard/reports/ar-aging', icon: '📉' },
      { label: 'AP Aging (Hutang)',     href: '/dashboard/reports/ap-aging', icon: '📈' },
      { label: 'Lap. Pengeluaran',      href: '/dashboard/reports/expenses', icon: '🔴' },
      { label: 'Lap. Pemasukan',        href: '/dashboard/reports/income',   icon: '🟢' },
      { label: 'Lap. Penjualan Detail', href: '/dashboard/reports/sales-detail', icon: '🧾' },
    ],
  },
  {
    group: 'Sistem',
    items: [{ label: 'Approvals', href: '/dashboard/approvals', icon: '✅' }],
  },
  {
    group: 'Admin',
    roles: ['SUPERADMIN', 'ADMIN'],
    items: [
      { label: 'Users', href: '/dashboard/users', icon: '🔑' },
      { label: 'Pengaturan Perusahaan', href: '/dashboard/settings', icon: '⚙️' },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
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

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {menuItems.map((group) => {
          if (
            mounted &&
            group.roles &&
            user &&
            !group.roles.includes(user.role)
          ) {
            return null;
          }

          return (
            <div key={group.group}>
              <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                {group.group}
              </p>

              <ul className="space-y-0.5">
                {group.items.map((item) => {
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