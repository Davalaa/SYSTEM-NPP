'use client';

import type { AgingBucket } from '@/lib/types';

interface Props {
  summary: AgingBucket & { total: number };
}

function formatRupiah(value: number) {
  return Number(value).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function AgingSummaryCards({ summary }: Props) {
  const buckets = [
    { label: 'Belum Jatuh Tempo', value: summary.current, color: 'text-green-600' },
    { label: '1-30 Hari', value: summary.days1to30, color: 'text-yellow-600' },
    { label: '31-60 Hari', value: summary.days31to60, color: 'text-orange-600' },
    { label: '61-90 Hari', value: summary.days61to90, color: 'text-red-500' },
    { label: '>90 Hari', value: summary.daysOver90, color: 'text-red-700' },
  ];

  return (
    <div className="mb-6 grid grid-cols-5 gap-3">
      {buckets.map((b) => (
        <div key={b.label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-500">{b.label}</p>
          <p className={`mt-1 text-lg font-bold ${b.color}`}>
            {formatRupiah(b.value)}
          </p>
        </div>
      ))}
    </div>
  );
}