// Kode akun default untuk auto-journal
export const ACC = {
  // ── ASET LANCAR ──────────────────────────────────────────────────
  KAS: '1-1000',
  BANK: '1-1100',
  PIUTANG_USAHA: '1-2000',
  PIUTANG_PEGAWAI: '1-2100',
  PIUTANG_LAINNYA: '1-2200',
  PERSEDIAAN: '1-3000',
  PPN_MASUKAN: '1-4000',         // Pajak Dibayar Dimuka — aset, bukan beban
  UANG_MUKA: '1-5000',
  BIAYA_DIBAYAR_DIMUKA: '1-6000',

  // ── ASET TETAP ───────────────────────────────────────────────────
  KENDARAAN: '1-7000',
  PERALATAN_KANTOR: '1-7100',
  PERABOT_KANTOR: '1-7200',
  AKUMULASI_PENYUSUTAN: '1-7900', // Contra-asset (saldo kredit)

  // ── LIABILITAS ───────────────────────────────────────────────────
  HUTANG_USAHA: '2-1000',
  HUTANG_GAJI: '2-2000',
  HUTANG_PPN_KELUARAN: '2-3000', // Pajak Yang Masih Harus Dibayar — titipan PPN ke negara
  BEBAN_MASIH_HARUS_DIBAYAR: '2-4000',
  HUTANG_LAINNYA: '2-5000',

  // ── EKUITAS ──────────────────────────────────────────────────────
  MODAL: '3-1000',
  LABA_DITAHAN: '3-2000',
  LABA_TAHUN_BERJALAN: '3-3000',

  // ── PENDAPATAN ───────────────────────────────────────────────────
  PENDAPATAN_PENJUALAN: '4-1000',
  PENDAPATAN_LAINNYA: '4-2000',

  // ── BEBAN ────────────────────────────────────────────────────────
  HPP: '5-1000',
  BEBAN_GAJI: '5-2000',
  BEBAN_MARKETING: '5-3000',
  BEBAN_OPERASIONAL: '5-4000',
  BEBAN_ADMINISTRASI: '5-5000',
  BEBAN_PAJAK: '5-6000',         // Hanya untuk pajak yang benar-benar jadi beban (bukan PPN normal)
  BEBAN_PENJUALAN: '5-7000',
  BEBAN_PENYUSUTAN: '5-8000',
  BEBAN_LAINNYA: '5-9000',
};


export const DEFAULT_COA = [
  // ══════════════════════════════════════════════════════════════════
  // ASET LANCAR
  // ══════════════════════════════════════════════════════════════════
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
    description: 'Tagihan kepada pelanggan dari penjualan',
  },
  {
    code: '1-2100',
    name: 'Piutang Pegawai',
    type: 'ASSET',
    description: 'Pinjaman atau uang muka kepada karyawan',
  },
  {
    code: '1-2200',
    name: 'Piutang Lain-lain',
    type: 'ASSET',
    description: 'Tagihan di luar piutang usaha dan piutang pegawai',
  },
  {
    code: '1-3000',
    name: 'Persediaan Barang',
    type: 'ASSET',
    description: 'Stok obat dan produk di gudang',
  },
  {
    code: '1-4000',
    name: 'Pajak Dibayar Dimuka (PPN Masukan)',
    type: 'ASSET',
    description: 'PPN yang dibayar ke vendor, dapat dikreditkan ke Hutang PPN Keluaran',
  },
  {
    code: '1-5000',
    name: 'Uang Muka',
    type: 'ASSET',
    description: 'Pembayaran di muka kepada vendor atau pihak ketiga',
  },
  {
    code: '1-6000',
    name: 'Biaya Dibayar Dimuka',
    type: 'ASSET',
    description: 'Beban yang sudah dibayar namun belum menjadi beban periode ini (prepaid)',
  },

  // ══════════════════════════════════════════════════════════════════
  // ASET TETAP
  // ══════════════════════════════════════════════════════════════════
  {
    code: '1-7000',
    name: 'Kendaraan',
    type: 'ASSET',
    description: 'Kendaraan operasional perusahaan',
  },
  {
    code: '1-7100',
    name: 'Peralatan Kantor',
    type: 'ASSET',
    description: 'Peralatan dan perlengkapan kantor',
  },
  {
    code: '1-7200',
    name: 'Perabot Kantor',
    type: 'ASSET',
    description: 'Meja, kursi, lemari, dan furnitur kantor',
  },
  {
    code: '1-7900',
    name: 'Akumulasi Penyusutan',
    type: 'ASSET',
    description: 'Akumulasi penyusutan seluruh aset tetap (saldo normal kredit / contra-asset)',
  },

  // ══════════════════════════════════════════════════════════════════
  // LIABILITAS LANCAR
  // ══════════════════════════════════════════════════════════════════
  {
    code: '2-1000',
    name: 'Hutang Usaha',
    type: 'LIABILITY',
    description: 'Tagihan dari vendor/supplier yang belum dibayar',
  },
  {
    code: '2-2000',
    name: 'Hutang Gaji',
    type: 'LIABILITY',
    description: 'Gaji karyawan yang sudah menjadi kewajiban namun belum dibayar',
  },
  {
    code: '2-3000',
    name: 'Pajak Yang Masih Harus Dibayar (Hutang PPN Keluaran)',
    type: 'LIABILITY',
    description: 'PPN yang dipungut dari customer, dititipkan untuk disetor ke negara',
  },
  {
    code: '2-4000',
    name: 'Beban Yang Masih Harus Dibayar',
    type: 'LIABILITY',
    description: 'Biaya yang sudah menjadi kewajiban namun belum dibayar (accrued expenses)',
  },
  {
    code: '2-5000',
    name: 'Hutang Lain-lain',
    type: 'LIABILITY',
    description: 'Kewajiban di luar hutang usaha dan pajak',
  },

  // ══════════════════════════════════════════════════════════════════
  // EKUITAS
  // ══════════════════════════════════════════════════════════════════
  {
    code: '3-1000',
    name: 'Modal',
    type: 'EQUITY',
    description: 'Modal disetor pemilik/pemegang saham perusahaan',
  },
  {
    code: '3-2000',
    name: 'Laba Ditahan',
    type: 'EQUITY',
    description: 'Akumulasi laba (rugi) dari tahun-tahun sebelumnya yang belum dibagikan',
  },
  {
    code: '3-3000',
    name: 'Laba (Rugi) Tahun Berjalan',
    type: 'EQUITY',
    description: 'Laba atau rugi periode akuntansi tahun ini',
  },

  // ══════════════════════════════════════════════════════════════════
  // PENDAPATAN
  // ══════════════════════════════════════════════════════════════════
  {
    code: '4-1000',
    name: 'Pendapatan Penjualan',
    type: 'REVENUE',
    description: 'Pendapatan dari penjualan produk (DPP, exclusive PPN)',
  },
  {
    code: '4-2000',
    name: 'Pendapatan Lain-lain',
    type: 'REVENUE',
    description: 'Pemasukan di luar penjualan (refund, bunga bank, selisih kurs, dll)',
  },

  // ══════════════════════════════════════════════════════════════════
  // BEBAN
  // ══════════════════════════════════════════════════════════════════
  {
    code: '5-1000',
    name: 'Harga Pokok Penjualan (HPP)',
    type: 'EXPENSE',
    description: 'Biaya perolehan produk yang terjual',
  },
  {
    code: '5-2000',
    name: 'Beban Gaji',
    type: 'EXPENSE',
    description: 'Biaya gaji dan tunjangan karyawan',
  },
  {
    code: '5-3000',
    name: 'Beban Marketing / Fee Marketing',
    type: 'EXPENSE',
    description: 'Biaya promosi, iklan, dan fee agen pemasaran',
  },
  {
    code: '5-4000',
    name: 'Beban Operasional',
    type: 'EXPENSE',
    description: 'Biaya operasional umum (listrik, air, internet, sewa, dll)',
  },
  {
    code: '5-5000',
    name: 'Beban Administrasi & Umum',
    type: 'EXPENSE',
    description: 'Biaya administrasi dan pengelolaan umum perusahaan',
  },
  {
    code: '5-6000',
    name: 'Beban Pajak',
    type: 'EXPENSE',
    description: 'Pajak yang benar-benar menjadi beban: PPh Badan, denda pajak, PPN yang tidak dapat dikreditkan',
  },
  {
    code: '5-7000',
    name: 'Beban Penjualan',
    type: 'EXPENSE',
    description: 'Biaya yang terkait langsung dengan kegiatan penjualan (ongkos kirim, packaging, dll)',
  },
  {
    code: '5-8000',
    name: 'Beban Penyusutan',
    type: 'EXPENSE',
    description: 'Penyusutan aset tetap periode berjalan',
  },
  {
    code: '5-9000',
    name: 'Beban Lain-lain',
    type: 'EXPENSE',
    description: 'Beban di luar kategori utama',
  },
];

