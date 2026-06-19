'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api from '@/lib/api';

interface SummaryData {
  masterData: { totalCustomers: number; totalProducts: number; totalVendors: number };
  sales: { totalQuotations: number; totalSalesOrders: number; totalConfirmedSalesValue: number };
  purchasing: { totalPurchaseRequests: number; totalPurchaseOrders: number; totalReceivedPurchaseValue: number };
  invoice: { totalInvoices: number; unpaid: number; paid: number; cancelled: number; totalUnpaidAmount: number; totalPaidAmount: number };
  cashflow: { totalCashIn: number; totalCashOut: number; netCashflow: number };
  inventory: { totalStockIn: number; totalStockOut: number; totalLowStockProducts: number; lowStockProducts: LowStockItem[] };
}

interface LowStockItem {
  productCode: string;
  productName: string;
  warehouseName: string;
  currentStock: number;
  minimumStock: number;
  unit: string;
}

interface InvoiceSummaryData {
  overview: {
    totalUnpaidAmount: number;
    totalPaidAmount: number;
    unpaid: number;
    paid: number;
  };
  latestInvoices: {
    id: string;
    invoiceNo: string;
    customerName: string;
    status: string;
    dueDate: string | null;
    grandTotal: number;
  }[];
}

interface SalesSummaryData {
  quotationStatus: { draft: number; waitingApproval: number; approved: number; converted: number };
  salesOrderStatus: { draft: number; confirmed: number; cancelled: number };
  latestQuotations: { id: string; quotationNo: string; customerName: string; status: string; grandTotal: number }[];
}

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

function StatCard({
  label,
  value,
  color = 'text-gray-900',
  sub,
}: {
  label: string;
  value: string | number;
  color?: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-gray-400">{sub}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [invoiceSummary, setInvoiceSummary] = useState<InvoiceSummaryData | null>(null);
  const [salesSummary, setSalesSummary] = useState<SalesSummaryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/summary'),
      api.get('/dashboard/invoice-summary'),
      api.get('/dashboard/sales-summary'),
    ]).then(([sRes, iRes, salRes]) => {
      setSummary(sRes.data.data);
      setInvoiceSummary(iRes.data.data);
      setSalesSummary(salRes.data.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div>
        <Header title="Dashboard" />
        <div className="flex h-96 items-center justify-center">
          <p className="text-sm text-gray-400">Memuat dashboard...</p>
        </div>
      </div>
    );
  }

  if (!summary || !invoiceSummary || !salesSummary) {
    return (
      <div>
        <Header title="Dashboard" />
        <div className="p-6 text-sm text-red-500">Gagal memuat data dashboard.</div>
      </div>
    );
  }

  const netCashflowColor =
    summary.cashflow.netCashflow >= 0 ? 'text-green-600' : 'text-red-600';

  return (
    <div>
      <Header title="Dashboard" />
      <div className="p-6 space-y-6">

        {/* Alert stok rendah */}
        {summary.inventory.totalLowStockProducts > 0 && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg">⚠️</span>
              <p className="text-sm font-semibold text-red-700">
                {summary.inventory.totalLowStockProducts} produk dengan stok di bawah minimum
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {summary.inventory.lowStockProducts.slice(0, 4).map((item, i) => (
                <div key={i} className="rounded-lg bg-white px-3 py-2 text-xs text-red-700 border border-red-100">
                  <p className="font-medium">{item.productName}</p>
                  <p className="text-red-400">{item.warehouseName} — Stok: {item.currentStock} / Min: {item.minimumStock} {item.unit}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cashflow */}
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
            Cashflow
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <StatCard
              label="Total Cash In"
              value={formatRupiah(summary.cashflow.totalCashIn)}
              color="text-green-600"
            />
            <StatCard
              label="Total Cash Out"
              value={formatRupiah(summary.cashflow.totalCashOut)}
              color="text-red-600"
            />
            <StatCard
              label="Net Cashflow"
              value={formatRupiah(summary.cashflow.netCashflow)}
              color={netCashflowColor}
            />
          </div>
        </div>

        {/* Invoice / Piutang */}
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
            Invoice & Piutang
          </h2>
          <div className="grid grid-cols-4 gap-4">
            <StatCard
              label="Total Invoice"
              value={summary.invoice.totalInvoices}
            />
            <StatCard
              label="Belum Lunas"
              value={summary.invoice.unpaid}
              color="text-yellow-600"
              sub={formatRupiah(summary.invoice.totalUnpaidAmount)}
            />
            <StatCard
              label="Sudah Lunas"
              value={summary.invoice.paid}
              color="text-green-600"
              sub={formatRupiah(summary.invoice.totalPaidAmount)}
            />
            <StatCard
              label="Dibatalkan"
              value={summary.invoice.cancelled}
              color="text-gray-400"
            />
          </div>
        </div>

        {/* Penjualan */}
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
            Penjualan
          </h2>
          <div className="grid grid-cols-4 gap-4">
            <StatCard
              label="Total Quotation"
              value={summary.sales.totalQuotations}
              sub={`${salesSummary.quotationStatus.waitingApproval} menunggu approval`}
            />
            <StatCard
              label="Quotation Approved"
              value={salesSummary.quotationStatus.approved}
              color="text-green-600"
            />
            <StatCard
              label="Total Sales Order"
              value={summary.sales.totalSalesOrders}
              sub={`${salesSummary.salesOrderStatus.confirmed} dikonfirmasi`}
            />
            <StatCard
              label="Nilai SO Confirmed"
              value={formatRupiah(Number(summary.sales.totalConfirmedSalesValue))}
              color="text-blue-600"
            />
          </div>
        </div>

        {/* Pembelian */}
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
            Pembelian
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <StatCard
              label="Purchase Request"
              value={summary.purchasing.totalPurchaseRequests}
            />
            <StatCard
              label="Purchase Order"
              value={summary.purchasing.totalPurchaseOrders}
            />
            <StatCard
              label="Nilai PO Diterima"
              value={formatRupiah(Number(summary.purchasing.totalReceivedPurchaseValue))}
              color="text-blue-600"
            />
          </div>
        </div>

        {/* Master Data */}
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
            Master Data
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <StatCard label="Total Customer" value={summary.masterData.totalCustomers} />
            <StatCard label="Total Produk" value={summary.masterData.totalProducts} />
            <StatCard label="Total Vendor" value={summary.masterData.totalVendors} />
          </div>
        </div>

        {/* Tabel invoice terbaru + quotation terbaru berdampingan */}
        <div className="grid grid-cols-2 gap-6">

          {/* Invoice terbaru */}
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-4">
              <h3 className="text-sm font-semibold text-gray-800">Invoice Terbaru</h3>
            </div>
            <div className="divide-y divide-gray-50">
              {invoiceSummary.latestInvoices.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-gray-400">Belum ada invoice</p>
              ) : (
                invoiceSummary.latestInvoices.slice(0, 5).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="text-xs font-medium text-gray-800">{inv.invoiceNo}</p>
                      <p className="text-xs text-gray-400">{inv.customerName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-gray-900">
                        {formatRupiah(inv.grandTotal)}
                      </p>
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        inv.status === 'PAID'
                          ? 'bg-green-100 text-green-700'
                          : inv.status === 'UNPAID'
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}>
                        {inv.status === 'PAID' ? 'Lunas' : inv.status === 'UNPAID' ? 'Belum Lunas' : 'Batal'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quotation terbaru */}
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-4">
              <h3 className="text-sm font-semibold text-gray-800">Quotation Terbaru</h3>
            </div>
            <div className="divide-y divide-gray-50">
              {salesSummary.latestQuotations.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-gray-400">Belum ada quotation</p>
              ) : (
                salesSummary.latestQuotations.slice(0, 5).map((q) => (
                  <div key={q.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="text-xs font-medium text-gray-800">{q.quotationNo}</p>
                      <p className="text-xs text-gray-400">{q.customerName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-gray-900">
                        {formatRupiah(q.grandTotal)}
                      </p>
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        q.status === 'APPROVED' ? 'bg-green-100 text-green-700'
                        : q.status === 'WAITING_APPROVAL' ? 'bg-yellow-100 text-yellow-700'
                        : q.status === 'CONVERTED' ? 'bg-purple-100 text-purple-700'
                        : q.status === 'REJECTED' ? 'bg-red-100 text-red-700'
                        : 'bg-gray-100 text-gray-600'
                      }`}>
                        {q.status === 'APPROVED' ? 'Disetujui'
                        : q.status === 'WAITING_APPROVAL' ? 'Menunggu'
                        : q.status === 'CONVERTED' ? 'Dikonversi'
                        : q.status === 'REJECTED' ? 'Ditolak'
                        : 'Draft'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Inventory */}
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
            Inventory
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <StatCard
              label="Total Stock In"
              value={summary.inventory.totalStockIn}
              color="text-green-600"
              sub="transaksi masuk"
            />
            <StatCard
              label="Total Stock Out"
              value={summary.inventory.totalStockOut}
              color="text-red-500"
              sub="transaksi keluar"
            />
            <StatCard
              label="Produk Stok Rendah"
              value={summary.inventory.totalLowStockProducts}
              color={summary.inventory.totalLowStockProducts > 0 ? 'text-red-600' : 'text-green-600'}
              sub={summary.inventory.totalLowStockProducts > 0 ? 'perlu restock' : 'semua aman'}
            />
          </div>
        </div>

      </div>
    </div>
  );
}