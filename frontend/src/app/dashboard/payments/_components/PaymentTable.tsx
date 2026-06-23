'use client';

import type { Payment, PaymentMethod } from '@/lib/types';

interface Props {
  payments: Payment[];
}

const methodLabel: Record<PaymentMethod, string> = {
  CASH: 'Tunai',
  BANK_TRANSFER: 'Transfer Bank',
  GIRO: 'Giro',
  OTHER: 'Lainnya',
};

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function PaymentTable({ payments }: Props) {
  if (payments.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada data payment.</p>
        <p className="mt-1 text-sm text-gray-400">
          Buat payment dari halaman Invoice.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No. Payment</th>
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">Invoice</th>
            <th className="px-4 py-3">Tanggal Bayar</th>
            <th className="px-4 py-3">Metode</th>
            <th className="px-4 py-3 text-right">Jumlah</th>
            <th className="px-4 py-3">Catatan</th>
            <th className="px-4 py-3">Dibuat Oleh</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {payments.map((p) => (
            <tr key={p.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                {p.paymentNo}
              </td>
              <td className="px-4 py-3 font-medium text-gray-900">
                {p.customer.name}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {p.invoice.invoiceNo}
              </td>
              <td className="px-4 py-3 text-gray-500">
                {new Date(p.paymentDate).toLocaleDateString('id-ID')}
              </td>
              <td className="px-4 py-3">
                <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                  {methodLabel[p.method]}
                </span>
              </td>
              <td className="px-4 py-3 text-right font-semibold text-green-700">
                {formatRupiah(p.amount)}
              </td>
              <td className="px-4 py-3 text-xs text-gray-400">
                {p.note ?? '-'}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">{p.createdBy?.name ?? '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}