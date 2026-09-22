'use client';

interface Prospect {
  id: string;
  name: string;
  type: string;
  address?: string;
  city?: string;
  picName?: string;
  phone?: string;
  status: string;
  notes?: string;
}

interface Props {
  prospects: Prospect[];
  onEdit: (p: Prospect) => void;
  onDelete: (p: Prospect) => void;
}

const STATUS_STYLE: Record<string, string> = {
  BELUM_DIHUBUNGI: 'bg-gray-100 text-gray-600',
  SUDAH_DIHUBUNGI: 'bg-blue-100 text-blue-700',
  DEAL: 'bg-green-100 text-green-700',
  TIDAK_TERTARIK: 'bg-red-100 text-red-600',
};

const STATUS_LABEL: Record<string, string> = {
  BELUM_DIHUBUNGI: 'Belum Dihubungi',
  SUDAH_DIHUBUNGI: 'Sudah Dihubungi',
  DEAL: 'Deal',
  TIDAK_TERTARIK: 'Tidak Tertarik',
};

export default function ProspectTable({ prospects, onEdit, onDelete }: Props) {
  if (prospects.length === 0) {
    return (
      <div className="py-16 text-center text-sm text-gray-400">
        Belum ada data prospek.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Nama</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Tipe</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Kota</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">PIC</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Telepon</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
            <th className="px-4 py-3 text-left font-medium text-gray-600">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {prospects.map((p) => (
            <tr key={p.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
              <td className="px-4 py-3 text-gray-600">{p.type}</td>
              <td className="px-4 py-3 text-gray-600">{p.city ?? '-'}</td>
              <td className="px-4 py-3 text-gray-600">{p.picName ?? '-'}</td>
              <td className="px-4 py-3 text-gray-600">{p.phone ?? '-'}</td>
              <td className="px-4 py-3">
                <span className={`rounded-full px-2 py-1 text-xs font-medium ${STATUS_STYLE[p.status] ?? 'bg-gray-100 text-gray-600'}`}>
                  {STATUS_LABEL[p.status] ?? p.status}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex gap-3">
                  <button onClick={() => onEdit(p)} className="text-blue-600 hover:underline">Edit</button>
                  <button onClick={() => onDelete(p)} className="text-red-600 hover:underline">Hapus</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
