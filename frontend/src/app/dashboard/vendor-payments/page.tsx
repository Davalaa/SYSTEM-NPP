'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import VendorPaymentTable from './_components/VendorPaymentTable';
import ExportButtons from '@/components/ExportButtons';
import api from '@/lib/api';
import type { VendorPayment } from '@/lib/types';

export default function VendorPaymentsPage() {
  const [payments, setPayments] = useState<VendorPayment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/vendor-payments');
      setPayments(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const totalAmount = payments.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div>
      <Header title="Vendor Payments" />
      <div className="p-6">
        <div className="mb-6 grid grid-cols-2 gap-4">
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Total Transaksi</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{payments.length}</p>
          </div>
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-gray-500">Total Dibayarkan ke Vendor</p>
            <p className="mt-1 text-xl font-bold text-red-600">
              {totalAmount.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })}
            </p>
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex-1 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
            💡 Vendor Payment dibuat dari halaman <strong>Vendor Bills</strong> — klik &quot;Bayar&quot; pada bill yang belum dibayar.
          </div>
          <ExportButtons baseUrl="/vendor-payments" filename="daftar-pembayaran-vendor" />
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Memuat data...</div>
        ) : (
          <VendorPaymentTable payments={payments} />
        )}
      </div>
    </div>
  );
}