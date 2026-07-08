export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: Record<string, boolean> | null;
}

// SUPERADMIN selalu bisa akses semua modul. Role lain dicek dari matrix
// permissions yang tersimpan di localStorage saat login.
export function canAccessModule(
  user: AuthUser | null,
  moduleKey: string,
): boolean {
  if (!user) return false;
  if (user.role === 'SUPERADMIN') return true;
  return user.permissions?.[moduleKey] === true;
}

export function getUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('user');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('accessToken');
}

export function logout() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('user');
  window.location.href = '/login';
}