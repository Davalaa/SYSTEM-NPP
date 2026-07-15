'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import type { Customer, SalesOrder } from '@/lib/types';

interface Props {
  onDone: () => void;
  onCancel: () => void;
}

export default function IncomingOotLetterFormModal({ onDone, onCancel }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [salesOrderId, setSalesOrderId] = useState('');
  const [letterNo, setLetterNo] = useState('');
  const [letterDate, setLetterDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [docTitle, setDocTitle] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/customers').then((res) => setCustomers(res.data));
    api.get('/sales-orders').then((res) => setSalesOrders(res.data));
  }, []);

  const salesOrderOptions = salesOrders
    .filter((so) => !customerId || so.customerId === customerId)
    .map((so) => ({ value: so.id, label: so.salesOrderNo }));

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

  const handleSubmit = async () => {
    setError('');
    if (!customerId) return setError('Customer wajib dipilih');
    if (!letterNo.trim()) return setError('Nomor surat wajib diisi');
    if (!letterDate) return setError('Tanggal surat wajib diisi');

    setLoading(true);
    try {
      await api.post('/incoming-oot-letters', {
        customerId,
        salesOrderId: salesOrderId || undefined,
        letterNo: letterNo.trim(),
        letterDate,
        docTitle: docTitle.trim() || undefined,
        attachmentUrl: attachmentUrl.trim() || undefined,
        note: note.trim() || undefined,
      });
      onDone();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          Catat Surat Pesanan dari Customer
        </h3>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          Untuk mengarsipkan bukti Surat Pesanan OOT/Prekursor yang dikirim customer
          sebelum barang dikirim/di-invoice. Nomor surat sesuai yang tertulis di surat asli.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Customer *
            </label>
            <SearchableSelect
              options={customers.map((c) => ({
                value: c.id,
                label: `${c.code} — ${c.name}`,
              }))}
              value={customerId}
              onChange={(v) => {
                setCustomerId(v);
                setSalesOrderId('');
              }}
              placeholder="Pilih customer..."
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Sales Order (opsional)
            </label>
            <SearchableSelect
              options={salesOrderOptions}
              value={salesOrderId}
              onChange={setSalesOrderId}
              placeholder="Kaitkan ke SO..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                No. Surat *
              </label>
              <input
                type="text"
                value={letterNo}
                onChange={(e) => setLetterNo(e.target.value)}
                placeholder="Nomor surat dari customer"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Tanggal Surat *
              </label>
              <input
                type="date"
                title="Tanggal surat"
                value={letterDate}
                onChange={(e) => setLetterDate(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Jenis Surat
            </label>
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Mis. Surat Pesanan OOT / Prekursor"
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Link/Path Scan Surat
            </label>
            <input
              type="text"
              value={attachmentUrl}
              onChange={(e) => setAttachmentUrl(e.target.value)}
              placeholder="Opsional — link Google Drive/scan dsb"
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Catatan
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Opsional"
              className={`${inputCls} resize-none`}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Batal
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}
