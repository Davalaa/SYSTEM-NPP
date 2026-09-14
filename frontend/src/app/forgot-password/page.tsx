'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';

type Step = 'EMAIL' | 'OTP' | 'NEW_PASSWORD' | 'DONE';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('EMAIL');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setInfo(res.data.message);
      setStep('OTP');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Tidak dapat terhubung ke server');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { email, otp });
      setResetToken(res.data.resetToken);
      setStep('NEW_PASSWORD');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Kode OTP tidak valid');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password tidak sama');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { resetToken, newPassword });
      setStep('DONE');
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Gagal mengubah password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow">
        <h1 className="mb-1 text-2xl font-bold text-gray-900">Lupa Password</h1>
        <p className="mb-6 text-sm text-gray-500">
          {step === 'EMAIL' && 'Masukkan email akunmu untuk minta kode OTP.'}
          {step === 'OTP' && 'Minta kode OTP-nya ke SUPERADMIN, lalu masukkan di sini.'}
          {step === 'NEW_PASSWORD' && 'Kode OTP benar — sekarang buat password baru.'}
          {step === 'DONE' && 'Password berhasil diganti.'}
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {info && step === 'OTP' && (
          <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
            {info}
          </div>
        )}

        {step === 'EMAIL' && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRequestOtp()}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 text-gray-900 focus:border-blue-500 focus:outline-none"
                placeholder="nama@npp.co.id"
              />
            </div>
            <button
              onClick={handleRequestOtp}
              disabled={loading || !email}
              className="w-full rounded-lg bg-blue-600 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Memproses...' : 'Minta Kode OTP'}
            </button>
          </div>
        )}

        {step === 'OTP' && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Kode OTP (6 digit)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && handleVerifyOtp()}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 text-center text-lg tracking-[0.5em] text-gray-900 focus:border-blue-500 focus:outline-none"
                placeholder="------"
              />
            </div>
            <button
              onClick={handleVerifyOtp}
              disabled={loading || otp.length !== 6}
              className="w-full rounded-lg bg-blue-600 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Memverifikasi...' : 'Verifikasi Kode'}
            </button>
            <button
              onClick={() => { setStep('EMAIL'); setOtp(''); setError(''); }}
              className="w-full text-center text-sm text-gray-500 hover:underline"
            >
              Salah email? Ulangi
            </button>
          </div>
        )}

        {step === 'NEW_PASSWORD' && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Password Baru</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 text-gray-900 focus:border-blue-500 focus:outline-none"
                placeholder="••••••••"
              />
              <p className="mt-1 text-xs text-gray-400">
                Minimal 8 karakter, mengandung huruf besar, huruf kecil, angka, dan karakter spesial.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Konfirmasi Password Baru</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleResetPassword()}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 text-gray-900 focus:border-blue-500 focus:outline-none"
                placeholder="••••••••"
              />
            </div>
            <button
              onClick={handleResetPassword}
              disabled={loading || !newPassword || !confirmPassword}
              className="w-full rounded-lg bg-blue-600 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Menyimpan...' : 'Ganti Password'}
            </button>
          </div>
        )}

        {step === 'DONE' && (
          <button
            onClick={() => router.push('/login')}
            className="w-full rounded-lg bg-blue-600 py-2.5 font-medium text-white hover:bg-blue-700"
          >
            Ke Halaman Login
          </button>
        )}

        {step !== 'DONE' && (
          <div className="mt-4 text-center">
            <Link href="/login" className="text-sm text-gray-500 hover:underline">
              Kembali ke Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
