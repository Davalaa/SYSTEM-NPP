'use client';

import { useRouter } from 'next/navigation';
import { logout } from '@/lib/auth';

interface HeaderProps {
  title: string;
}

export default function Header({ title }: HeaderProps) {
  const router = useRouter();

  const handleLogout = () => {
    logout();
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-6">
      <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
      <button
        onClick={handleLogout}
        className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
      >
        Keluar
      </button>
    </header>
  );
}