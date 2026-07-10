import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
});

// Sebelum setiap request, tempelkan token kalau ada
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Kalau backend balas 401 (token expired/invalid), tendang ke login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== 'undefined' &&
      error.response?.status === 401 &&
      window.location.pathname !== '/login'
    ) {
      localStorage.removeItem('accessToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export default api;

async function downloadFile(
  url: string,
  fallbackFilename: string,
  mimeType: string,
) {
  const response = await api.get(url, { responseType: 'blob' });
  const blob = new Blob([response.data], { type: mimeType });
  const downloadUrl = window.URL.createObjectURL(blob);

  // Pakai nama file dari backend (Content-Disposition) kalau ada,
  // supaya nama file ikut mengikuti isi (mis. filter kategori)
  const disposition = response.headers['content-disposition'] as
    | string
    | undefined;
  const filename =
    disposition?.match(/filename="?([^";]+)"?/)?.[1] ?? fallbackFilename;

  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(downloadUrl);
}

export function downloadPdf(url: string, filename: string) {
  return downloadFile(url, filename, 'application/pdf');
}

export function downloadExcel(url: string, filename: string) {
  return downloadFile(
    url,
    filename,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
}