'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import api from '@/lib/api';
import type { CompanySetting } from '@/lib/types';

// Pengaturan kop surat dokumen (SPH & Invoice): logo, alamat, no HP,
// no izin legal, dan rekening pembayaran.
export default function SettingsPage() {
  const [setting, setSetting] = useState<CompanySetting | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    companyName: '',
    address: '',
    phone: '',
    email: '',
    npwp: '',
    licenseNumbers: '',
    idak: '',
    cdob: '',
    bankName: '',
    bankAccountName: '',
    bankAccountNo: '',
    city: '',
    signatoryName: '',
    signatoryTitle: '',
    defaultVatRate: '11',
    vatEffectiveDate: '',
    sphSignatoryName: '',
    sphSignatoryTitle: '',
  });

  useEffect(() => {
    api
      .get('/company-settings')
      .then((res) => {
        setSetting(res.data);
        setForm({
          companyName: res.data.companyName ?? '',
          address: res.data.address ?? '',
          phone: res.data.phone ?? '',
          email: res.data.email ?? '',
          npwp: res.data.npwp ?? '',
          licenseNumbers: res.data.licenseNumbers ?? '',
          idak: res.data.idak ?? '',
          cdob: res.data.cdob ?? '',
          bankName: res.data.bankName ?? '',
          bankAccountName: res.data.bankAccountName ?? '',
          bankAccountNo: res.data.bankAccountNo ?? '',
          city: res.data.city ?? '',
          signatoryName: res.data.signatoryName ?? '',
          signatoryTitle: res.data.signatoryTitle ?? '',
          sphSignatoryName: res.data.sphSignatoryName ?? '',
          sphSignatoryTitle: res.data.sphSignatoryTitle ?? '',
          defaultVatRate: String(res.data.defaultVatRate ?? '11'),
          vatEffectiveDate: res.data.vatEffectiveDate
            ? new Date(res.data.vatEffectiveDate).toISOString().split('T')[0]
            : '',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (field: keyof typeof form, value: string) =>
    setForm((p) => ({ ...p, [field]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const res = await api.put('/company-settings', {
        ...form,
        defaultVatRate: form.defaultVatRate ? Number(form.defaultVatRate) : undefined,
        vatEffectiveDate: form.vatEffectiveDate ? form.vatEffectiveDate : undefined,
      });
      setSetting(res.data);
      setMessage('Pengaturan perusahaan berhasil disimpan.');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (file: File | null) => {
    if (!file) return;
    setError('');
    setMessage('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/company-settings/logo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSetting(res.data);
      setMessage('Logo berhasil diupload.');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal mengupload logo');
    } finally {
      setUploading(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none';

  return (
    <div>
      <Header title="Pengaturan Perusahaan" />
      <div className="p-6">
        <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
          💡 Data di sini dipakai untuk <strong>kop surat PDF</strong> (SPH
          &amp; Invoice): logo, alamat, no HP, no izin legal, dan rekening
          pembayaran.
        </div>

        {message && (
          <div className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">
            Memuat data...
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-6">
            <form
              onSubmit={handleSave}
              className="col-span-2 space-y-4 rounded-xl border border-gray-100 bg-white p-6 shadow-sm"
            >
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Nama Perusahaan *
                </label>
                <input
                  type="text"
                  required
                  value={form.companyName}
                  onChange={(e) => set('companyName', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Alamat
                </label>
                <textarea
                  value={form.address}
                  onChange={(e) => set('address', e.target.value)}
                  rows={2}
                  className={`${inputCls} resize-none`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    No. HP / Telepon
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => set('phone', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => set('email', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  NPWP
                </label>
                <input
                  type="text"
                  value={form.npwp}
                  onChange={(e) => set('npwp', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  No. Izin Legal (satu per baris)
                </label>
                <textarea
                  value={form.licenseNumbers}
                  onChange={(e) => set('licenseNumbers', e.target.value)}
                  rows={3}
                  placeholder={'NIB: 1234567890123\nSIPA: ...\nIzin PBF: ...'}
                  className={`${inputCls} resize-none font-mono`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    IDAK
                  </label>
                  <input
                    type="text"
                    value={form.idak}
                    onChange={(e) => set('idak', e.target.value)}
                    placeholder="02200004700980007"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    CDOB
                  </label>
                  <input
                    type="text"
                    value={form.cdob}
                    onChange={(e) => set('cdob', e.target.value)}
                    placeholder="022000047009800080005"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4">
                <p className="mb-3 text-sm font-semibold text-gray-800">
                  Rekening Pembayaran (tampil di Invoice)
                </p>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Nama Bank
                    </label>
                    <input
                      type="text"
                      value={form.bankName}
                      onChange={(e) => set('bankName', e.target.value)}
                      placeholder="BCA / Mandiri"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      No. Rekening
                    </label>
                    <input
                      type="text"
                      value={form.bankAccountNo}
                      onChange={(e) => set('bankAccountNo', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Atas Nama
                    </label>
                    <input
                      type="text"
                      value={form.bankAccountName}
                      onChange={(e) => set('bankAccountName', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4">
                <p className="mb-3 text-sm font-semibold text-gray-800">
                  Penutup Surat (SPH &amp; Invoice)
                </p>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Kota
                    </label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => set('city', e.target.value)}
                      placeholder="Bekasi"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Nama Penandatangan
                    </label>
                    <input
                      type="text"
                      value={form.signatoryName}
                      onChange={(e) => set('signatoryName', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Jabatan
                    </label>
                    <input
                      type="text"
                      value={form.signatoryTitle}
                      onChange={(e) => set('signatoryTitle', e.target.value)}
                      placeholder="General Manager"
                      className={inputCls}
                    />
                  </div>

                  {/* ── Penandatangan Khusus SPH (General Manager) ── */}
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Penandatangan SPH (General Manager)
                    </label>
                    <input
                      type="text"
                      value={form.sphSignatoryName}
                      onChange={(e) => set('sphSignatoryName', e.target.value)}
                      placeholder="Nama General Manager"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Jabatan SPH
                    </label>
                    <input
                      type="text"
                      value={form.sphSignatoryTitle}
                      onChange={(e) => set('sphSignatoryTitle', e.target.value)}
                      placeholder="General Manager"
                      className={inputCls}
                    />
                  </div>

                </div>
                <p className="mt-2 text-xs text-gray-400">
                  Dipakai untuk penutup surat &quot;Hormat Kami&quot; di SPH dan surat pengantar tagihan Invoice.
                </p>
              </div>

              {/* ── Pengaturan Pajak ──────────────────────────────────── */}
              <div className="border-t border-gray-100 pt-4">
                <p className="mb-1 text-sm font-semibold text-gray-800">Pengaturan Pajak (PPN)</p>
                <p className="mb-3 text-xs text-gray-500">
                  Tarif PPN default untuk produk baru. Perubahan di sini TIDAK otomatis mengubah
                  tarif produk lama — hanya berlaku untuk produk yang dibuat setelah perubahan ini.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Tarif PPN Default (%)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={form.defaultVatRate}
                        onChange={(e) => set('defaultVatRate', e.target.value)}
                        className={`${inputCls} w-32`}
                        placeholder="11"
                      />
                      <span className="text-sm text-gray-500">%</span>
                    </div>
                    <p className="mt-1 text-xs text-gray-400">
                      Standar saat ini: 11% (PMK No.116/PMK.010/2022)
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">
                      Berlaku Sejak (opsional)
                    </label>
                    <input
                      type="date"
                      value={form.vatEffectiveDate}
                      onChange={(e) => set('vatEffectiveDate', e.target.value)}
                      className={inputCls}
                    />
                    <p className="mt-1 text-xs text-gray-400">
                      Audit trail — sejak kapan tarif ini berlaku
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <p className="mb-3 text-sm font-semibold text-gray-800">
                Logo Perusahaan
              </p>
              <div className="mb-4 flex h-40 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50">
                {setting?.logoBase64 ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={setting.logoBase64}
                    alt="Logo perusahaan"
                    className="max-h-32 max-w-full object-contain"
                  />
                ) : (
                  <p className="text-sm text-gray-400">
                    Belum ada logo (memakai logo bawaan)
                  </p>
                )}
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleLogoUpload(e.target.files?.[0] ?? null)}
                disabled={uploading}
                className="w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100"
              />
              <p className="mt-2 text-xs text-gray-400">
                PNG/JPG/WebP, maksimal 1 MB. Logo tampil di kop surat SPH dan
                Invoice.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
