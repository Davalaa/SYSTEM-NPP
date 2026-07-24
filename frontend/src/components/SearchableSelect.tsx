'use client';

import { useId } from 'react';
import Select, { type StylesConfig } from 'react-select';

export interface Option {
  value: string;
  label: string;
}

interface Props {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  isDisabled?: boolean;
  align?: 'left' | 'right';
}

// Disamain manual ke pola input lu: border-gray-300, rounded-lg/rounded,
// focus border-blue-500, text-sm, text-gray-900, placeholder:text-gray-400
const buildStyles = (align: 'left' | 'right'): StylesConfig<Option, false> => ({
  control: (base, state) => ({
    ...base,
    minHeight: '34px',
    borderRadius: '6px',
    borderColor: state.isFocused ? '#3b82f6' : '#d1d5db', // blue-500 / gray-300
    boxShadow: 'none',
    fontSize: '0.875rem', // text-sm
    '&:hover': { borderColor: state.isFocused ? '#3b82f6' : '#d1d5db' },
  }),
  valueContainer: (base) => ({
    ...base,
    padding: '0 8px',
    justifyContent: align === 'right' ? 'flex-end' : 'flex-start',
  }),
  input: (base) => ({ ...base, margin: 0, color: '#111827' }), // text-gray-900
  singleValue: (base) => ({ ...base, color: '#111827' }),
  placeholder: (base) => ({ ...base, color: '#9ca3af' }), // text-gray-400
  indicatorSeparator: () => ({ display: 'none' }),
  dropdownIndicator: (base) => ({ ...base, padding: '0 8px', color: '#9ca3af' }),
  clearIndicator: (base) => ({ ...base, padding: '0 4px', color: '#9ca3af' }),
  menu: (base) => ({ ...base, fontSize: '0.875rem', zIndex: 60 }),
  menuPortal: (base) => ({ ...base, zIndex: 60 }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? '#2563eb' // blue-600
      : state.isFocused
        ? '#eff6ff' // blue-50
        : 'white',
    color: state.isSelected ? 'white' : '#111827',
    cursor: 'pointer',
  }),
});

const cleanString = (str: string) =>
  str
    .toLowerCase()
    .replace(/[.,\-_/()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const customFilterOption = (
  candidate: { label: string; value: string; data: Option },
  rawInput: string
): boolean => {
  if (!rawInput) return true;
  const keywords = cleanString(rawInput).split(' ').filter(Boolean);
  if (keywords.length === 0) return true;
  const target = cleanString(`${candidate.label} ${candidate.value}`);
  return keywords.every((kw) => target.includes(kw));
};

export default function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = '-- Pilih --',
  isDisabled,
  align = 'left',
}: Props) {
  const instanceId = useId();
  return (
    <Select<Option, false>
      instanceId={instanceId}
      options={options}
      value={options.find((o) => o.value === value) ?? null}
      onChange={(opt) => onChange(opt?.value ?? '')}
      filterOption={customFilterOption}
      placeholder={placeholder}
      isDisabled={isDisabled}
      isClearable
      noOptionsMessage={() => 'Tidak ditemukan'}
      // Portal ke body: wajib, karena dropdown ini dipakai di dalam
      // <div className="overflow-x-auto"> (tabel) dan modal (z-50).
      // Tanpa ini, dropdown akan terpotong oleh overflow tabel.
      menuPortalTarget={typeof document !== 'undefined' ? document.body : undefined}
      styles={buildStyles(align)}
      classNamePrefix="rs"
    />
  );
}