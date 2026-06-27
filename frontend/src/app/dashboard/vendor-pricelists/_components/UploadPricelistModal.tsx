'use client';

import { useState, useRef } from 'react';
import api from '@/lib/api';
import type { Vendor } from '@/lib/types';

interface Props {
  vendors: Vendor[];
  onSuccess: () => void;
  onCancel: () => void;
}

export default function UploadPricelistModal({ vendors, onSuccess, onCancel }: Props) {
  const [vendorId, setVendorId] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDownloadTemplate = async () => {
    const res = await api.get('/vendor-pricelists/template', { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-pricelist.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorId) { setError('Pilih vendor terlebih dahulu'); return; }
    if (!file) { setError('Pilih file terlebih dahulu'); return; }

    const formData = new FormData();
    formData.append('vendorId', vendorId);
    formData.append('file', file);
    if (note) formData.append('note', note);

    setLoading(true);
    setError('');
    try {
      await api.post('/vendor-pricelists/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal upload pricelist');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
        <div className="border-b px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">Upload Pricelist Vendor</h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Download template */}
          <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-blue-800">Download Template Excel</p>
              <p className="text-xs text-blue-600 mt-0.5">Gunakan template ini agar data terbaca dengan benar</p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              Download Template
            </button>
          </div>

          {/* Vendor */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Vendor *</label>
            <select
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Pilih Vendor --</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.code} - {v.name}
                </option>
              ))}
            </select>
          </div>

          {/* File */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">File Pricelist *</label>
            <div
              onClick={() => fileRef.current?.click()}
              className="cursor-pointer rounded-lg border-2 border-dashed border-gray-300 p-6 text-center hover:border-blue-400 hover:bg-blue-50 transition-colors"
            >
              {file ? (
                <div>
                  <p className="text-sm font-medium text-gray-800">{file.name}</p>
                  <p className="text-xs text-gray-500 mt-1">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              ) : (
                <div>
                  <p className="text-sm text-gray-500">Klik untuk pilih file</p>
                  <p className="text-xs text-gray-400 mt-1">.xlsx, .xls, atau .pdf</p>
                </div>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          {/* Note */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Catatan</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Misal: Pricelist berlaku Januari 2025"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Mengupload...' : 'Upload Pricelist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
