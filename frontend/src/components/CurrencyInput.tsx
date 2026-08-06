'use client';

import { InputHTMLAttributes } from 'react';

// Format angka jadi "1.000.000" (titik ribuan ala Rupiah) supaya admin
// langsung sadar kalau salah ketik jumlah nol.
export function formatThousands(digits: string | number | null | undefined): string {
  const clean = String(digits ?? '').replace(/\D/g, '');
  if (!clean) return '';
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// Kebalikannya: buang semua titik/karakter non-digit, balik ke angka polos
// (string) supaya tetap kompatibel dengan Number(form.amount) di handler lama.
export function unformatThousands(formatted: string): string {
  return formatted.replace(/\D/g, '');
}

interface CurrencyInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: string | number;
  onChange: (value: string) => void;
}

// Drop-in pengganti <input type="number"> untuk field nominal/harga: tampilan
// pakai titik ribuan, tapi value yang dikirim ke onChange tetap angka polos
// tanpa titik (sama seperti sebelumnya).
export default function CurrencyInput({ value, onChange, ...rest }: CurrencyInputProps) {
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formatThousands(value)}
      onChange={(e) => onChange(unformatThousands(e.target.value))}
    />
  );
}
