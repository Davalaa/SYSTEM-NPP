// Kode akun default untuk auto-journal
export const ACC = {
  KAS: '1-1000',
  BANK: '1-1100',
  PIUTANG_USAHA: '1-2000',
  PERSEDIAAN: '1-3000',
  HUTANG_USAHA: '2-1000',
  HUTANG_GAJI: '2-2000',
  MODAL: '3-1000',
  PENDAPATAN_PENJUALAN: '4-1000',
  PENDAPATAN_LAINNYA: '4-2000',
  HPP: '5-1000',
  BEBAN_GAJI: '5-2000',
  BEBAN_MARKETING: '5-3000',
  BEBAN_OPERASIONAL: '5-4000',
  BEBAN_ADMINISTRASI: '5-5000',
  BEBAN_PAJAK: '5-6000',
  BEBAN_LAINNYA: '5-9000',
};

export const DEFAULT_COA = [
  // ASET
  {
    code: '1-1000',
    name: 'Kas',
    type: 'ASSET',
    description: 'Uang tunai di tangan',
  },
  {
    code: '1-1100',
    name: 'Bank',
    type: 'ASSET',
    description: 'Rekening bank perusahaan',
  },
  {
    code: '1-2000',
    name: 'Piutang Usaha',
    type: 'ASSET',
    description: 'Tagihan kepada pelanggan',
  },
  {
    code: '1-3000',
    name: 'Persediaan Barang',
    type: 'ASSET',
    description: 'Stok obat dan produk',
  },
  // LIABILITAS
  {
    code: '2-1000',
    name: 'Hutang Usaha',
    type: 'LIABILITY',
    description: 'Tagihan dari vendor/supplier',
  },
  {
    code: '2-2000',
    name: 'Hutang Gaji',
    type: 'LIABILITY',
    description: 'Gaji karyawan yang belum dibayar',
  },
  // EKUITAS
  {
    code: '3-1000',
    name: 'Modal',
    type: 'EQUITY',
    description: 'Modal pemilik perusahaan',
  },
  // PENDAPATAN
  {
    code: '4-1000',
    name: 'Pendapatan Penjualan',
    type: 'REVENUE',
    description: 'Pendapatan dari penjualan produk',
  },
  {
    code: '4-2000',
    name: 'Pendapatan Lain-lain',
    type: 'REVENUE',
    description: 'Pemasukan di luar penjualan (refund, bunga bank, PPN, dll)',
  },
  // BEBAN
  {
    code: '5-1000',
    name: 'Harga Pokok Penjualan (HPP)',
    type: 'EXPENSE',
    description: 'Biaya produk yang terjual',
  },
  {
    code: '5-2000',
    name: 'Beban Gaji',
    type: 'EXPENSE',
    description: 'Biaya gaji karyawan',
  },
  {
    code: '5-3000',
    name: 'Beban Marketing / Fee Marketing',
    type: 'EXPENSE',
    description: 'Biaya promosi dan fee marketing',
  },
  {
    code: '5-4000',
    name: 'Beban Operasional',
    type: 'EXPENSE',
    description: 'Biaya operasional umum',
  },
  {
    code: '5-5000',
    name: 'Beban Administrasi',
    type: 'EXPENSE',
    description: 'Biaya administrasi dan umum',
  },
  {
    code: '5-6000',
    name: 'Beban Pajak (PPN)',
    type: 'EXPENSE',
    description: 'Pembayaran PPN dan pajak lainnya',
  },
  {
    code: '5-9000',
    name: 'Beban Lain-lain',
    type: 'EXPENSE',
    description: 'Beban di luar kategori utama',
  },
];
