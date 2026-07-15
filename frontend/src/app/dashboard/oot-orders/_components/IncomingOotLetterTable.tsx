'use client';

import type { IncomingOotLetter } from '@/lib/types';

interface Props {
  letters: IncomingOotLetter[];
  onDelete: (letter: IncomingOotLetter) => void;
}

export default function IncomingOotLetterTable({ letters, onDelete }: Props) {
  if (letters.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
        <p className="text-gray-400">Belum ada surat pesanan dari customer yang tercatat.</p>
        <p className="mt-1 text-sm text-gray-400">
          Klik &quot;Catat Surat&quot; untuk mengarsipkan surat yang diterima.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="px-4 py-3">No. Surat</th>
            <th className="px-4 py-3">Customer</th>
            <th className="px-4 py-3">Tanggal</th>
            <th className="px-4 py-3">Jenis</th>
            <th className="px-4 py-3">Sales Order</th>
            <th className="px-4 py-3">Dicatat Oleh</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {letters.map((letter) => (
            <tr key={letter.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-mono text-xs font-medium text-gray-800">
                {letter.letterNo}
                {letter.attachmentUrl && (
                  <a
                    href={letter.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 text-blue-600 hover:underline"
                  >
                    (scan)
                  </a>
                )}
              </td>
              <td className="px-4 py-3 font-medium text-gray-900">
                {letter.customer.name}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {new Date(letter.letterDate).toLocaleDateString('id-ID')}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {letter.docTitle ?? '-'}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {letter.salesOrder?.salesOrderNo ?? '-'}
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">
                {letter.createdBy?.name ?? '-'}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => onDelete(letter)}
                    className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Hapus
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
