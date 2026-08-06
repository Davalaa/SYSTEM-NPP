'use client';

import { useState } from 'react';
import PpnTab from './_components/PpnTab';
import PphTab from './_components/PphTab';

type Tab = 'PPN' | 'PPH';

export default function PajakPage() {
  const [tab, setTab] = useState<Tab>('PPN');

  return (
    <div className="p-6">
      <div className="mb-4">
        <h1 className="text-xl font-semibold text-gray-900">Pajak</h1>
        <p className="mt-1 text-sm text-gray-500">
          Penyetoran/kompensasi PPN dan pencatatan kewajiban PPh & pajak lainnya.
        </p>
      </div>

      <div className="mb-6 flex gap-1 border-b border-gray-200">
        <button
          onClick={() => setTab('PPN')}
          className={`px-4 py-2 text-sm font-medium ${
            tab === 'PPN'
              ? 'border-b-2 border-purple-600 text-purple-700'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          PPN
        </button>
        <button
          onClick={() => setTab('PPH')}
          className={`px-4 py-2 text-sm font-medium ${
            tab === 'PPH'
              ? 'border-b-2 border-purple-600 text-purple-700'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          PPh & Lainnya
        </button>
      </div>

      {tab === 'PPN' ? <PpnTab /> : <PphTab />}
    </div>
  );
}
