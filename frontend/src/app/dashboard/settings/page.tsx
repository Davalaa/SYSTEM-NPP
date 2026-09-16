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
    stampBase64: '',
    signatureSphBase64: '',
    signatureInvoiceBase64: '',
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
          stampBase64: res.data.stampBase64 ?? '',
          signatureSphBase64: res.data.signatureSphBase64 ?? '',
          signatureInvoiceBase64: res.data.signatureInvoiceBase64 ?? '',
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

  const handleRemoveBase64 = (field: 'stampBase64' | 'signatureSphBase64' | 'signatureInvoiceBase64') => {
    setSetting((p) => (p ? { ...p, [field]: '' } : null));
    setForm((p) => ({ ...p, [field]: '' }));
  };

  const handleBase64Upload = (field: 'stampBase64' | 'signatureSphBase64' | 'signatureInvoiceBase64', file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      setSetting((p) => (p ? { ...p, [field]: base64 } : null));
      setForm((p) => ({ ...p, [field]: base64 }));
    };
    reader.readAsDataURL(file);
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

              {/* Pengaturan Pajak (PPN) disembunyikan: defaultVatRate/vatEffectiveDate
                  belum disambungkan ke logic manapun (produk, quotation, SO, invoice
                  masih pakai taxRate per baris manual), jadi mengubahnya di sini tidak
                  berefek apa-apa ke transaksi. Field form/DB tetap ada, tinggal
                  dimunculkan lagi kalau fiturnya sudah benar-benar diimplementasikan. */}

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

            <div className="flex flex-col gap-6">
              <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
                <p className="mb-3 text-sm font-semibold text-gray-800">
                  Logo Perusahaan
                </p>
                <div className="mb-4 flex h-32 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50">
                  {setting?.logoBase64 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={setting.logoBase64}
                      alt="Logo perusahaan"
                      className="max-h-24 max-w-full object-contain"
                    />
                  ) : (
                    <p className="text-sm text-gray-400">Belum ada logo</p>
                  )}
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleLogoUpload(e.target.files?.[0] ?? null)}
                  disabled={uploading}
                  className="w-full text-xs text-gray-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-2 file:py-1 file:text-xs file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>

              <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <p className="mb-3 text-sm font-semibold text-gray-800">
                    Cap Perusahaan (Universal)
                  </p>
                  <div className="mb-4 flex h-32 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 overflow-hidden relative">
                    {setting?.stampBase64 ? (
                      <>
                        <img
                          src={setting.stampBase64}
                          alt="Cap perusahaan"
                          className="max-h-24 max-w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveBase64('stampBase64')}
                          className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded hover:bg-red-600 text-xs"
                        >
                          Hapus
                        </button>
                      </>
                    ) : (
                      <p className="text-sm text-gray-400">Belum ada cap</p>
                    )}
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    handleBase64Upload('stampBase64', e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                  className="w-full text-xs text-gray-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-2 file:py-1 file:text-xs file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>

              <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <p className="mb-3 text-sm font-semibold text-gray-800">
                    Tanda Tangan SPH
                  </p>
                  <div className="mb-4 flex h-32 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 overflow-hidden relative">
                    {setting?.signatureSphBase64 ? (
                      <>
                        <img
                          src={setting.signatureSphBase64}
                          alt="Ttd SPH"
                          className="max-h-24 max-w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveBase64('signatureSphBase64')}
                          className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded hover:bg-red-600 text-xs"
                        >
                          Hapus
                        </button>
                      </>
                    ) : (
                      <p className="text-sm text-gray-400">Belum ada ttd</p>
                    )}
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    handleBase64Upload('signatureSphBase64', e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                  className="w-full text-xs text-gray-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-2 file:py-1 file:text-xs file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>

              <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <p className="mb-3 text-sm font-semibold text-gray-800">
                    Tanda Tangan Invoice
                  </p>
                  <div className="mb-4 flex h-32 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 overflow-hidden relative">
                    {setting?.signatureInvoiceBase64 ? (
                      <>
                        <img
                          src={setting.signatureInvoiceBase64}
                          alt="Ttd Invoice"
                          className="max-h-24 max-w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveBase64('signatureInvoiceBase64')}
                          className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded hover:bg-red-600 text-xs"
                        >
                          Hapus
                        </button>
                      </>
                    ) : (
                      <p className="text-sm text-gray-400">Belum ada ttd</p>
                    )}
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    handleBase64Upload('signatureInvoiceBase64', e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                  className="w-full text-xs text-gray-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-2 file:py-1 file:text-xs file:font-medium file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
