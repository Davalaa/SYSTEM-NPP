'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';

interface JournalEntry {
  id: string;
  date: string;
  description: string;
  refType: string;
  refId: string;
  lines: JournalLine[];
}

interface JournalLine {
  id: string;
  amount: string;
  debitAccountId?: string | null;
  creditAccountId?: string | null;
  debitAccount?: { code: string; name: string } | null;
  creditAccount?: { code: string; name: string } | null;
}

interface Props {
  refId: string;
  onClose: () => void;
}

function formatRupiah(value: string | number) {
  return Number(value || 0).toLocaleString('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });
}

export default function JournalModal({ refId, onClose }: Props) {
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get(`/accounting/journals?refId=${refId}`)
      .then((res) => {
        setJournals(res.data);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [refId]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-3xl rounded-xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">
            Jurnal Akuntansi Otomatis
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="py-8 text-center text-gray-500">Memuat jurnal...</div>
        ) : journals.length === 0 ? (
          <div className="py-8 text-center text-gray-500">
            Belum ada jurnal yang ter-generate untuk transaksi ini.
          </div>
        ) : (
          <div className="max-h-[70vh] overflow-y-auto space-y-6">
            {journals.map((journal) => (
              <div key={journal.id} className="rounded-lg border border-gray-200 bg-white shadow-sm">
                <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{journal.description}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {new Date(journal.date).toLocaleString('id-ID')} | Ref: {journal.refType}
                      </p>
                    </div>
                  </div>
                </div>
                <table className="w-full text-sm">
                  <thead className="bg-white border-b border-gray-100 text-gray-500">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Akun</th>
                      <th className="px-4 py-2 text-right font-medium w-1/4">Debit</th>
                      <th className="px-4 py-2 text-right font-medium w-1/4">Kredit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {journal.lines.map((line) => {
                      if (line.debitAccountId && line.debitAccount) {
                        return (
                          <tr key={line.id} className="hover:bg-blue-50/50">
                            <td className="px-4 py-2 text-gray-800">
                              <span className="font-mono text-xs mr-2 text-gray-500">{line.debitAccount.code}</span>
                              {line.debitAccount.name}
                            </td>
                            <td className="px-4 py-2 text-right text-gray-900 font-medium">
                              {formatRupiah(line.amount)}
                            </td>
                            <td className="px-4 py-2 text-right text-gray-400">-</td>
                          </tr>
                        );
                      } else if (line.creditAccountId && line.creditAccount) {
                        return (
                          <tr key={line.id} className="hover:bg-blue-50/50">
                            <td className="px-4 py-2 text-gray-800 pl-8">
                              <span className="font-mono text-xs mr-2 text-gray-500">{line.creditAccount.code}</span>
                              {line.creditAccount.name}
                            </td>
                            <td className="px-4 py-2 text-right text-gray-400">-</td>
                            <td className="px-4 py-2 text-right text-gray-900 font-medium">
                              {formatRupiah(line.amount)}
                            </td>
                          </tr>
                        );
                      }
                      return null;
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
