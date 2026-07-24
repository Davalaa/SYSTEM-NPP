'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import Header from '@/components/Header';
import api from '@/lib/api';

interface CoaAccount {
  id: string;
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
  cashFlowCategory: 'OPERATING' | 'INVESTING' | 'FINANCING' | 'EXCLUDED';
  isHeader: boolean;
  isPostable: boolean;
  parentId: string | null;
}

const TYPE_LABELS: Record<CoaAccount['type'], string> = {
  ASSET:     'Aset',
  LIABILITY: 'Kewajiban',
  EQUITY:    'Ekuitas',
  REVENUE:   'Pendapatan',
  EXPENSE:   'Beban',
};

const TYPE_COLORS: Record<CoaAccount['type'], string> = {
  ASSET:     'bg-blue-50 text-blue-700',
  LIABILITY: 'bg-red-50 text-red-700',
  EQUITY:    'bg-purple-50 text-purple-700',
  REVENUE:   'bg-green-50 text-green-700',
  EXPENSE:   'bg-orange-50 text-orange-700',
};

interface TreeNode extends CoaAccount {
  children: TreeNode[];
}

const fmt = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

function buildTree(accounts: CoaAccount[]): TreeNode[] {
  const byId = new Map<string, TreeNode>(
    accounts.map((a) => [a.id, { ...a, children: [] }]),
  );
  const roots: TreeNode[] = [];
  for (const acc of byId.values()) {
    if (acc.parentId && byId.has(acc.parentId)) {
      byId.get(acc.parentId)!.children.push(acc);
    } else {
      roots.push(acc);
    }
  }
  const sortRec = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => a.code.localeCompare(b.code));
    nodes.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

function TreeRow({
  node,
  depth,
  expanded,
  toggle,
  filter,
  balanceMap,
}: {
  node: TreeNode;
  depth: number;
  expanded: Set<string>;
  toggle: (id: string) => void;
  filter: string;
  balanceMap: Map<string, number>;
}) {
  const isExpanded = expanded.has(node.id);
  const hasChildren = node.children.length > 0;

  const matchesFilter = (n: TreeNode): boolean => {
    if (!filter) return true;
    const q = filter.toLowerCase();
    if (n.code.includes(q) || n.name.toLowerCase().includes(q)) return true;
    return n.children.some(matchesFilter);
  };
  if (!matchesFilter(node)) return null;

  return (
    <>
      <div
        className={`flex items-center gap-3 border-b border-gray-100 px-5 py-2.5 hover:bg-gray-50 ${
          node.isHeader ? 'bg-gray-50/60' : ''
        }`}
        style={{ paddingLeft: `${depth * 1.5 + 1.25}rem` }}
      >
        <button
          onClick={() => hasChildren && toggle(node.id)}
          className={`w-4 text-xs text-gray-400 ${hasChildren ? 'hover:text-gray-600' : 'invisible'}`}
        >
          {hasChildren ? (isExpanded ? '▼' : '▶') : '•'}
        </button>

        <span className="w-24 shrink-0 font-mono text-xs text-indigo-600">{node.code}</span>

        <span className={`flex-1 ${node.isHeader ? 'font-bold text-gray-900' : 'text-gray-700'}`}>
          {node.name}
        </span>

        <span className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-medium ${TYPE_COLORS[node.type]}`}>
          {TYPE_LABELS[node.type]}
        </span>

        {node.isHeader ? (
          <span className="shrink-0 rounded-lg bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-600">
            Header
          </span>
        ) : (
          <span className="shrink-0 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
            Postable
          </span>
        )}

        <span className="w-24 shrink-0 text-right text-xs text-gray-400">
          {node.cashFlowCategory}
        </span>

        <span
          className={`w-36 shrink-0 text-right font-mono text-xs ${
            node.isHeader ? 'font-bold text-gray-900' : 'text-gray-700'
          } ${(balanceMap.get(node.code) ?? 0) < 0 ? 'text-red-600' : ''}`}
        >
          {fmt(balanceMap.get(node.code) ?? 0)}
        </span>
      </div>

      {isExpanded &&
        node.children.map((child) => (
          <TreeRow
            key={child.id}
            node={child}
            depth={depth + 1}
            expanded={expanded}
            toggle={toggle}
            filter={filter}
            balanceMap={balanceMap}
          />
        ))}
    </>
  );
}

export default function ChartOfAccountsPage() {
  const [accounts, setAccounts] = useState<CoaAccount[]>([]);
  const [balanceMap, setBalanceMap] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [coaRes, balanceRes] = await Promise.all([
        api.get('/accounting/coa'),
        api.get('/accounting/trial-balance'),
      ]);
      setAccounts(coaRes.data);
      setBalanceMap(
        new Map(balanceRes.data.map((a: { code: string; balance: number }) => [a.code, a.balance])),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const tree = useMemo(() => buildTree(accounts), [accounts]);

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpanded(new Set(accounts.map((a) => a.id)));
  const collapseAll = () => setExpanded(new Set());

  return (
    <div>
      <Header title="Bagan Akun (Chart of Accounts)" />
      <div className="p-6">
        <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-xs text-blue-700">
          Hierarki {accounts.length} akun 8-digit — akun Header (grup) tidak bisa dijurnal, hanya akun Postable.
        </div>

        <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
          <div className="min-w-60 flex-1">
            <label className="mb-1 block text-sm font-medium text-gray-700">Cari Akun</label>
            <input
              type="text"
              placeholder="Kode atau nama akun..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            onClick={expandAll}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Buka Semua
          </button>
          <button
            onClick={collapseAll}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Tutup Semua
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          {loading ? (
            <div className="py-16 text-center text-sm text-gray-400">Memuat Bagan Akun...</div>
          ) : (
            <div>
              <div className="flex items-center gap-3 border-b border-gray-200 bg-gray-50 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <span className="w-4" />
                <span className="w-24">Kode</span>
                <span className="flex-1">Nama Akun</span>
                <span className="shrink-0">Tipe</span>
                <span className="shrink-0">Status</span>
                <span className="w-24 text-right">Arus Kas</span>
                <span className="w-36 text-right">Saldo</span>
              </div>
              {tree.map((root) => (
                <TreeRow
                  key={root.id}
                  node={root}
                  depth={0}
                  expanded={filter ? new Set(accounts.map((a) => a.id)) : expanded}
                  toggle={toggle}
                  filter={filter}
                  balanceMap={balanceMap}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
