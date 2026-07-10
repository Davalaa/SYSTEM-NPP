import type { Product } from '@/lib/types';

// Opsi satuan yang tersedia untuk sebuah produk — dari daftar konversi yang
// didaftarkan, atau fallback ke satuan dasar produk kalau belum ada yang
// didaftarkan sama sekali.
export function getUnitOptions(
  product: Product | undefined,
): { unitName: string; conversionFactor: number; isBase: boolean }[] {
  if (!product) return [];
  if (product.unitConversions && product.unitConversions.length > 0) {
    return product.unitConversions.map((u) => ({
      unitName: u.unitName,
      conversionFactor: Number(u.conversionFactor),
      isBase: u.isBase,
    }));
  }
  return [{ unitName: product.unit, conversionFactor: 1, isBase: true }];
}

// Konversi qty dari satu satuan ke satuan lain untuk produk yang sama.
// Null kalau hasilnya pecahan (tidak bisa dikonversi bulat) atau satuan tidak dikenal.
export function convertQuantity(
  options: { unitName: string; conversionFactor: number }[],
  quantity: number,
  fromUnit: string,
  toUnit: string,
): number | null {
  const from = options.find((o) => o.unitName === fromUnit);
  const to = options.find((o) => o.unitName === toUnit);
  if (!from || !to || !quantity) return null;

  const baseQuantity = quantity * from.conversionFactor;
  const result = baseQuantity / to.conversionFactor;
  const rounded = Math.round(result * 1e6) / 1e6;

  if (Math.abs(rounded - Math.round(rounded)) > 1e-6) return null;
  return Math.round(rounded);
}

// Konversi harga per satuan saat satuan diganti — kebalikan dari qty:
// makin besar satuannya, makin mahal harga per unit-nya. Boleh pecahan
// (harga tidak wajib bulat seperti qty). Null kalau satuan tidak dikenal.
export function convertPrice(
  options: { unitName: string; conversionFactor: number }[],
  price: number,
  fromUnit: string,
  toUnit: string,
): number | null {
  const from = options.find((o) => o.unitName === fromUnit);
  const to = options.find((o) => o.unitName === toUnit);
  if (!from || !to) return null;

  const pricePerBase = price / from.conversionFactor;
  const result = pricePerBase * to.conversionFactor;
  return Math.round(result * 100) / 100;
}
