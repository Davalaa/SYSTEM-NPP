'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api from '@/lib/api';
import type { AuthUser } from '@/lib/auth';

type DashboardSummary = {
  masterData: {
    totalCustomers: number;
    totalProducts: number;
    totalVendors: number;
  };
  sales: {
    totalQuotations: number;
    totalSalesOrders: number;
    totalConfirmedSalesValue: number;
  };
  purchasing: {
    totalPurchaseRequests: number;
    totalPurchaseOrders: number;
    totalReceivedPurchaseValue: number;
  };
  invoice: {
    totalInvoices: number;
    unpaid: number;
    paid: number;
    cancelled: number;
    totalUnpaidAmount: number;
    totalPaidAmount: number;
  };
  payment: {
    totalPayments: number;
    totalPaymentAmount: number;
  };
  vendorPayment: {
    totalVendorPayments: number;
    totalVendorPaymentAmount: number;
  };
  cashflow: {
    totalCashIn: number;
    totalCashOut: number;
    netCashflow: number;
  };
  inventory: {
    totalStockIn: number;
    totalStockOut: number;
    totalLowStockProducts: number;
    lowStockProducts: {
      productId: string;
      productCode: string;
      productName: string;
      warehouseId: string;
      warehouseName: string;
      currentStock: number;
      minimumStock: number;
    }[];
  };
};

function formatRupiah(value: number) {
  return Number(value || 0).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

function StatCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
}) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      <p className="text-sm text-gray-500">{title}</p>
      <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
      {subtitle && <p className="mt-1 text-xs text-gray-400">{subtitle}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');

    try {
      const [userRes, summaryRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/dashboard/summary'),
      ]);

      setUser(userRes.data);
      setSummary(summaryRes.data.data);
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal memuat dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  return (
    <div>
      <Header title="Dashboard" />

      <div className="p-6">
        {loading && (
          <div className="rounded-xl bg-white p-6 text-sm text-gray-500 shadow-sm">
            Memuat dashboard...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && user && summary && (
          <div className="space-y-6">
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-gray-900">
                Selamat datang, {user.name} 👋
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                Role: {user.role} · {user.email}
              </p>
              <p className="mt-4 text-sm text-gray-400">
                Sistem NPP Business Operating System siap digunakan.
                Pilih menu di sebelah kiri untuk memulai.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Customer"
                value={summary.masterData.totalCustomers}
                subtitle="Master data customer"
              />
              <StatCard
                title="Total Produk"
                value={summary.masterData.totalProducts}
                subtitle="Master data produk"
              />
              <StatCard
                title="Total Vendor"
                value={summary.masterData.totalVendors}
                subtitle="Master data vendor"
              />
              <StatCard
                title="Low Stock"
                value={summary.inventory.totalLowStockProducts}
                subtitle="Produk stok rendah"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Quotation"
                value={summary.sales.totalQuotations}
                subtitle="Total quotation"
              />
              <StatCard
                title="Sales Order"
                value={summary.sales.totalSalesOrders}
                subtitle="Total sales order"
              />
              <StatCard
                title="Nilai SO Confirmed"
                value={formatRupiah(summary.sales.totalConfirmedSalesValue)}
                subtitle="Sales order confirmed"
              />
              <StatCard
                title="Invoice"
                value={summary.invoice.totalInvoices}
                subtitle="Total invoice"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Invoice Belum Lunas"
                value={summary.invoice.unpaid}
                subtitle={formatRupiah(summary.invoice.totalUnpaidAmount)}
              />
              <StatCard
                title="Invoice Lunas"
                value={summary.invoice.paid}
                subtitle={formatRupiah(summary.invoice.totalPaidAmount)}
              />
              <StatCard
                title="Cash In"
                value={formatRupiah(summary.cashflow.totalCashIn)}
                subtitle="Total pembayaran customer"
              />
              <StatCard
                title="Cash Out"
                value={formatRupiah(summary.cashflow.totalCashOut)}
                subtitle="Total pembayaran vendor"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl bg-white p-5 shadow-sm">
                <h3 className="text-base font-semibold text-gray-900">
                  Ringkasan Purchasing
                </h3>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-gray-50 p-4">
                    <p className="text-xs text-gray-500">Purchase Request</p>
                    <p className="mt-1 text-xl font-bold text-gray-900">
                      {summary.purchasing.totalPurchaseRequests}
                    </p>
                  </div>

                  <div className="rounded-lg bg-gray-50 p-4">
                    <p className="text-xs text-gray-500">Purchase Order</p>
                    <p className="mt-1 text-xl font-bold text-gray-900">
                      {summary.purchasing.totalPurchaseOrders}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-lg bg-gray-50 p-4">
                  <p className="text-xs text-gray-500">
                    Total Purchase Received
                  </p>
                  <p className="mt-1 text-xl font-bold text-gray-900">
                    {formatRupiah(
                      summary.purchasing.totalReceivedPurchaseValue,
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-white p-5 shadow-sm">
                <h3 className="text-base font-semibold text-gray-900">
                  Ringkasan Inventory
                </h3>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-green-50 p-4">
                    <p className="text-xs text-green-600">Stock In</p>
                    <p className="mt-1 text-xl font-bold text-green-700">
                      {summary.inventory.totalStockIn}
                    </p>
                  </div>

                  <div className="rounded-lg bg-red-50 p-4">
                    <p className="text-xs text-red-600">Stock Out</p>
                    <p className="mt-1 text-xl font-bold text-red-700">
                      {summary.inventory.totalStockOut}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-lg bg-yellow-50 p-4">
                  <p className="text-xs text-yellow-700">
                    Produk stok rendah
                  </p>
                  <p className="mt-1 text-xl font-bold text-yellow-800">
                    {summary.inventory.totalLowStockProducts}
                  </p>
                </div>
              </div>
            </div>

            {summary.inventory.lowStockProducts.length > 0 && (
              <div className="rounded-xl bg-white p-5 shadow-sm">
                <h3 className="text-base font-semibold text-gray-900">
                  Produk Stok Rendah
                </h3>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
                      <tr>
                        <th className="px-4 py-3">Kode</th>
                        <th className="px-4 py-3">Produk</th>
                        <th className="px-4 py-3">Gudang</th>
                        <th className="px-4 py-3 text-right">Stok</th>
                        <th className="px-4 py-3 text-right">Minimum</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {summary.inventory.lowStockProducts.map((item) => (
                        <tr key={`${item.productId}-${item.warehouseId}`}>
                          <td className="px-4 py-3 font-mono text-xs text-gray-600">
                            {item.productCode}
                          </td>
                          <td className="px-4 py-3 font-medium text-gray-900">
                            {item.productName}
                          </td>
                          <td className="px-4 py-3 text-gray-500">
                            {item.warehouseName}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-red-600">
                            {item.currentStock}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-500">
                            {item.minimumStock}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}