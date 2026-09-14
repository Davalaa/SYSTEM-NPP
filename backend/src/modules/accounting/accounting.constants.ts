import { AccountType, CashFlowCategory } from '@prisma/client';

export interface CoaEntry {
  code: string;
  name: string;
  type: AccountType;
  isHeader: boolean;
  isPostable: boolean;
  parentCode: string | null;
  cashFlowCategory: CashFlowCategory;
}

export const DEFAULT_COA: CoaEntry[] = [
  // ═══════════════════════════════════════════════════════════════════
  // 10000000 — A S E T
  // ═══════════════════════════════════════════════════════════════════
  { code: '10000000', name: 'ASET', type: 'ASSET', isHeader: true, isPostable: false, parentCode: null, cashFlowCategory: 'OPERATING' },

  // ── 11 Investasi ──────────────────────────────────────────────────
  { code: '11000000', name: 'Investasi', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '10000000', cashFlowCategory: 'INVESTING' },
  { code: '11110000', name: 'Deposito', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '11000000', cashFlowCategory: 'INVESTING' },
  { code: '11110100', name: 'Deposito ……………….', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '11110000', cashFlowCategory: 'INVESTING' },
  { code: '11110200', name: 'Deposito ……………….', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '11110000', cashFlowCategory: 'INVESTING' },
  { code: '11120000', name: 'Saham', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '11000000', cashFlowCategory: 'INVESTING' },
  { code: '11120100', name: 'Saham ......', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '11120000', cashFlowCategory: 'INVESTING' },
  { code: '11120200', name: 'Saham ......', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '11120000', cashFlowCategory: 'INVESTING' },

  // ── 12 Kas dan Bank (EXCLUDED dari cashflow karena target rekonsiliasi) ──
  { code: '12000000', name: 'Kas dan Bank', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '10000000', cashFlowCategory: 'EXCLUDED' },
  { code: '12100000', name: 'Kas', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '12000000', cashFlowCategory: 'EXCLUDED' },
  { code: '12101000', name: 'Kas - IDR', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12100000', cashFlowCategory: 'EXCLUDED' },
  { code: '12102000', name: 'Kas - USD', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12100000', cashFlowCategory: 'EXCLUDED' },
  { code: '12109000', name: 'Kas Transit', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12100000', cashFlowCategory: 'EXCLUDED' },
  { code: '12200000', name: 'Bank', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '12000000', cashFlowCategory: 'EXCLUDED' },
  { code: '12201000', name: 'Bank BNI 46 - IDR (B01)', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12200000', cashFlowCategory: 'EXCLUDED' },
  { code: '12202000', name: 'Bank BJB - IDR (B02)', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12200000', cashFlowCategory: 'EXCLUDED' },
  { code: '12203000', name: 'Bank OCBC - IDR (B03)', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12200000', cashFlowCategory: 'EXCLUDED' },
  { code: '12204000', name: 'Bank OCBC - IDR (B04)', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12200000', cashFlowCategory: 'EXCLUDED' },
  { code: '12205000', name: 'Bank Banten - IDR (B05)', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12200000', cashFlowCategory: 'EXCLUDED' },
  { code: '12210000', name: 'Bank Garansi', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12200000', cashFlowCategory: 'EXCLUDED' },
  { code: '12209000', name: 'Bank Transit', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '12200000', cashFlowCategory: 'EXCLUDED' },

  // ── 13 Piutang ────────────────────────────────────────────────────
  { code: '13000000', name: 'Piutang', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '10000000', cashFlowCategory: 'OPERATING' },
  { code: '13010000', name: 'Piutang Pelanggan', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '13000000', cashFlowCategory: 'OPERATING' },
  { code: '13020000', name: 'Piutang Pegawai', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '13000000', cashFlowCategory: 'OPERATING' },
  { code: '13030000', name: 'Piutang Hasil Investasi', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '13000000', cashFlowCategory: 'OPERATING' },
  { code: '13090000', name: 'Piutang Lainnya', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '13000000', cashFlowCategory: 'OPERATING' },

  // ── 14 Pembayaran Dimuka ──────────────────────────────────────────
  { code: '14000000', name: 'Pembayaran Dimuka', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '10000000', cashFlowCategory: 'OPERATING' },
  { code: '14010000', name: 'Uang Muka Pembelian', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '14000000', cashFlowCategory: 'OPERATING' },
  { code: '14010200', name: 'Uang Muka Umum', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '14000000', cashFlowCategory: 'OPERATING' },

  // ── 15 Persediaan ─────────────────────────────────────────────────
  { code: '15000000', name: 'Persediaan Barang Dagang', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '10000000', cashFlowCategory: 'OPERATING' },
  { code: '15010000', name: 'Persediaan Barang Dagang', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '15000000', cashFlowCategory: 'OPERATING' },

  // ── 16 Pajak Dibayar Dimuka ───────────────────────────────────────
  { code: '16000000', name: 'Pajak Dibayar Dimuka', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '10000000', cashFlowCategory: 'OPERATING' },
  { code: '16010000', name: 'Pajak Dimuka - PPh Pasal 22', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '16000000', cashFlowCategory: 'OPERATING' },
  { code: '16020000', name: 'Pajak Dimuka - PPh Pasal 23', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '16000000', cashFlowCategory: 'OPERATING' },
  { code: '16030000', name: 'Pajak Dimuka - PPh Pasal 25', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '16000000', cashFlowCategory: 'OPERATING' },
  { code: '16040000', name: 'Pajak Dimuka - PPN Masukan', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '16000000', cashFlowCategory: 'OPERATING' },

  // ── 17 Biaya Dibayar Dimuka ───────────────────────────────────────
  { code: '17000000', name: 'Biaya Dibayar Dimuka', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '10000000', cashFlowCategory: 'OPERATING' },
  { code: '17010000', name: 'Sewa Dibayar Dimuka', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '17000000', cashFlowCategory: 'OPERATING' },
  { code: '17020000', name: 'Asuransi Dibayar Dimuka', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '17000000', cashFlowCategory: 'OPERATING' },
  { code: '17090000', name: 'Biaya Dimuka Lainnya', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '17000000', cashFlowCategory: 'OPERATING' },

  // ── 18 Aktiva Tetap ───────────────────────────────────────────────
  { code: '18000000', name: 'Aktiva Tetap', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '10000000', cashFlowCategory: 'INVESTING' },
  { code: '18100000', name: 'Harga Perolehan', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '18000000', cashFlowCategory: 'INVESTING' },
  { code: '18101000', name: 'Tanah', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18100000', cashFlowCategory: 'INVESTING' },
  { code: '18102000', name: 'Gedung', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18100000', cashFlowCategory: 'INVESTING' },
  { code: '18103000', name: 'Kendaraan', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18100000', cashFlowCategory: 'INVESTING' },
  { code: '18104000', name: 'Peralatan Kantor', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18100000', cashFlowCategory: 'INVESTING' },
  { code: '18105000', name: 'Perabot Kantor', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18100000', cashFlowCategory: 'INVESTING' },
  { code: '18200000', name: 'Akumulasi Penyusutan', type: 'ASSET', isHeader: true, isPostable: false, parentCode: '18000000', cashFlowCategory: 'INVESTING' },
  { code: '18201000', name: 'Akm. Penys. - Gedung', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18200000', cashFlowCategory: 'INVESTING' },
  { code: '18202000', name: 'Akm. Penys. - Kendaraan', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18200000', cashFlowCategory: 'INVESTING' },
  { code: '18203000', name: 'Akm. Penys. - Peralatan Kantor', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18200000', cashFlowCategory: 'INVESTING' },
  { code: '18204000', name: 'Akm. Penys. - Perabot Kantor', type: 'ASSET', isHeader: false, isPostable: true, parentCode: '18200000', cashFlowCategory: 'INVESTING' },

  // ═══════════════════════════════════════════════════════════════════
  // 20000000 — K E W A J I B A N
  // ═══════════════════════════════════════════════════════════════════
  { code: '20000000', name: 'KEWAJIBAN', type: 'LIABILITY', isHeader: true, isPostable: false, parentCode: null, cashFlowCategory: 'OPERATING' },

  // ── 21 Utang Usaha ────────────────────────────────────────────────
  { code: '21000000', name: 'Utang Usaha', type: 'LIABILITY', isHeader: true, isPostable: false, parentCode: '20000000', cashFlowCategory: 'OPERATING' },
  { code: '21010000', name: 'Utang Supplier', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '21000000', cashFlowCategory: 'OPERATING' },
  { code: '21020000', name: 'Uang Muka Pelanggan', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '21000000', cashFlowCategory: 'OPERATING' },

  // ── 22 Utang Pajak ────────────────────────────────────────────────
  { code: '22000000', name: 'Utang Pajak', type: 'LIABILITY', isHeader: true, isPostable: false, parentCode: '20000000', cashFlowCategory: 'OPERATING' },
  { code: '22010000', name: 'Utang Pajak PPh Pasal 21', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  { code: '22020000', name: 'Utang Pajak PPh Pasal 23', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  { code: '22030000', name: 'Utang Pajak PPh Pasal 4(2)', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  { code: '22040000', name: 'Utang Pajak Pasal 25', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  { code: '22050000', name: 'Utang Pajak Pasal 29', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  { code: '22060000', name: 'Utang Pajak Pertambahan Nilai', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  { code: '22061000', name: 'PPN Masukan', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  { code: '22062000', name: 'PPN Keluaran', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  { code: '22070000', name: 'Utang Pajak PBB', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },
  // Akun kliring sementara buat Settlement Tahunan PPh Badan: menampung Pajak
  // Kini penuh (Dr 80999900/Cr akun ini), lalu di jurnal yang sama langsung
  // dinetting habis lawan Pajak Dimuka PPh 22/23/25 + sisa PPh 29 — saldo
  // akun ini akan selalu nol di luar detik proses settlement itu sendiri.
  { code: '22080000', name: 'Utang PPh Badan (Pajak Kini)', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '22000000', cashFlowCategory: 'OPERATING' },

  // ── 24 Biaya Yang Masih Harus Dibayar ─────────────────────────────
  { code: '24000000', name: 'Biaya Yang Masih Harus Dibayar', type: 'LIABILITY', isHeader: true, isPostable: false, parentCode: '20000000', cashFlowCategory: 'OPERATING' },
  { code: '24010000', name: 'BYMD - Konsultan, Aktuaris, Notaris', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '24000000', cashFlowCategory: 'OPERATING' },
  { code: '24020000', name: 'BYMD - Komisi Penjualan', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '24000000', cashFlowCategory: 'OPERATING' },
  { code: '24090000', name: 'BYMD - Biaya Operasional Lainnya', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '24000000', cashFlowCategory: 'OPERATING' },

  // ── 25 Utang Lain-lain ────────────────────────────────────────────
  { code: '25000000', name: 'Utang Lain-lain', type: 'LIABILITY', isHeader: true, isPostable: false, parentCode: '20000000', cashFlowCategory: 'OPERATING' },
  { code: '25010000', name: 'Utang Lain - Leasing', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '25000000', cashFlowCategory: 'OPERATING' },
  { code: '25020000', name: 'Utang Lain - Pemegang Saham', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '25000000', cashFlowCategory: 'FINANCING' },
  { code: '25090000', name: 'Utang Lain - Lainya', type: 'LIABILITY', isHeader: false, isPostable: true, parentCode: '25000000', cashFlowCategory: 'OPERATING' },

  // ═══════════════════════════════════════════════════════════════════
  // 30000000 — E K U I T A S
  // ═══════════════════════════════════════════════════════════════════
  { code: '30000000', name: 'E K U I T A S', type: 'EQUITY', isHeader: true, isPostable: false, parentCode: null, cashFlowCategory: 'FINANCING' },

  // ── 31 Modal ──────────────────────────────────────────────────────
  { code: '31000000', name: 'Modal', type: 'EQUITY', isHeader: true, isPostable: false, parentCode: '30000000', cashFlowCategory: 'FINANCING' },
  { code: '31100000', name: 'Modal Disetor', type: 'EQUITY', isHeader: true, isPostable: false, parentCode: '31000000', cashFlowCategory: 'FINANCING' },
  { code: '31101000', name: 'Saham - Bapak Edy JR', type: 'EQUITY', isHeader: false, isPostable: true, parentCode: '31100000', cashFlowCategory: 'FINANCING' },
  { code: '31102000', name: 'Saham - Ibu Zulmi Natria Helfi', type: 'EQUITY', isHeader: false, isPostable: true, parentCode: '31100000', cashFlowCategory: 'FINANCING' },
  { code: '31103000', name: 'Saham - Ibu Winarti', type: 'EQUITY', isHeader: false, isPostable: true, parentCode: '31100000', cashFlowCategory: 'FINANCING' },

  // ── 32 Saldo Laba ─────────────────────────────────────────────────
  { code: '32000000', name: 'Saldo Laba', type: 'EQUITY', isHeader: true, isPostable: false, parentCode: '30000000', cashFlowCategory: 'FINANCING' },
  { code: '32010000', name: 'Laba Belum Dibagi', type: 'EQUITY', isHeader: false, isPostable: true, parentCode: '32000000', cashFlowCategory: 'FINANCING' },
  { code: '32020000', name: 'Deviden', type: 'EQUITY', isHeader: false, isPostable: true, parentCode: '32000000', cashFlowCategory: 'FINANCING' },

  // ── 33 Laba Tahun Berjalan ────────────────────────────────────────
  { code: '33000000', name: 'Laba Tahun Berjalan', type: 'EQUITY', isHeader: false, isPostable: true, parentCode: '30000000', cashFlowCategory: 'FINANCING' },

  // ═══════════════════════════════════════════════════════════════════
  // 40000000 — PENDAPATAN
  // ═══════════════════════════════════════════════════════════════════
  { code: '40000000', name: 'PENDAPATAN', type: 'REVENUE', isHeader: true, isPostable: false, parentCode: null, cashFlowCategory: 'OPERATING' },
  { code: '41000000', name: 'Penjualan Alat Kesehatan', type: 'REVENUE', isHeader: true, isPostable: false, parentCode: '40000000', cashFlowCategory: 'OPERATING' },
  { code: '41010000', name: 'Alat Kesehatan - Medis', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '41000000', cashFlowCategory: 'OPERATING' },
  { code: '41020000', name: 'Alat Kesehatan - Non Medis', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '41000000', cashFlowCategory: 'OPERATING' },
  { code: '42000000', name: 'Penjualan .....', type: 'REVENUE', isHeader: true, isPostable: false, parentCode: '40000000', cashFlowCategory: 'OPERATING' },
  { code: '42010000', name: '.........', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '42000000', cashFlowCategory: 'OPERATING' },
  { code: '42020000', name: '.........', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '42000000', cashFlowCategory: 'OPERATING' },

  // ═══════════════════════════════════════════════════════════════════
  // 50000000 — HARGA POKOK PENJUALAN
  // ═══════════════════════════════════════════════════════════════════
  { code: '50000000', name: 'Harga Pokok Penjualan', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: null, cashFlowCategory: 'OPERATING' },
  { code: '51000000', name: 'Saldo Awal Barang Dagang', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '50000000', cashFlowCategory: 'OPERATING' },
  { code: '52000000', name: 'Pembelian Barang Dagang', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: '50000000', cashFlowCategory: 'OPERATING' },
  { code: '52010000', name: 'By. Pembelian', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '52000000', cashFlowCategory: 'OPERATING' },
  { code: '52020000', name: 'By. Angkut Pembelian', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '52000000', cashFlowCategory: 'OPERATING' },
  { code: '52030000', name: 'Retur Pembelian', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '52000000', cashFlowCategory: 'OPERATING' },
  { code: '53000000', name: 'Pot. Pembelian', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '50000000', cashFlowCategory: 'OPERATING' },
  { code: '54000000', name: 'Harga Pokok Penjualan (Realized)', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '50000000', cashFlowCategory: 'OPERATING' },
  { code: '55000000', name: '....', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '50000000', cashFlowCategory: 'OPERATING' },
  { code: '58000000', name: 'By. Lainnya', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '50000000', cashFlowCategory: 'OPERATING' },
  { code: '59000000', name: 'Saldo Akhir Persediaan', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '50000000', cashFlowCategory: 'OPERATING' },

  // ═══════════════════════════════════════════════════════════════════
  // 6x000000 — BEBAN USAHA
  // ═══════════════════════════════════════════════════════════════════
  { code: '6000000', name: 'Beban Usaha', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: null, cashFlowCategory: 'OPERATING' },

  // ── 61 Biaya Pemasaran ────────────────────────────────────────────
  { code: '6100000', name: 'Biaya Pemasaran', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: '6000000', cashFlowCategory: 'OPERATING' },
  { code: '61010000', name: 'By. Gaji dan Tunjangan', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61020000', name: 'By. Entertain', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61030000', name: 'By. Sponsor, Iklan dan Promosi', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61040000', name: 'By. Angkut Penjualan', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61050000', name: 'By. Perjalanan Dinas', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61060000', name: 'By. Pesangon', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61070000', name: 'By. Komisi Penjualan', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61080000', name: '...', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61090000', name: '...', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },
  { code: '61990000', name: 'By. Pemasaran Lainnya', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6100000', cashFlowCategory: 'OPERATING' },

  // ── 62 Biaya Umum dan Administrasi ────────────────────────────────
  { code: '6200000', name: 'Biaya Umum dan Administrasi', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: '6000000', cashFlowCategory: 'OPERATING' },

  // ── 621 Biaya Umum ────────────────────────────────────────────────
  { code: '6210000', name: 'Biaya Umum', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: '6200000', cashFlowCategory: 'OPERATING' },
  { code: '62101000', name: 'By. Gaji dan Tunjangan', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62102000', name: 'By. BPJS', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62103000', name: 'By.Telepon dan Internet', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62104000', name: 'By. Listrik dan Air', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62105000', name: 'By. BBM, Parkir dan Toll', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62106000', name: 'By. Pos', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62107000', name: 'By. Pemeliharaan dan Perbaikan Gedung', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62108000', name: 'By. Pemeliharaan dan Perbaikan Kendaraan', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62109000', name: 'By. Pemeliharaan dan Perbaikan Peralatan Kantor', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62110000', name: 'By. Jasa Profesional', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62111000', name: 'By. Administrasi Bank', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62112000', name: 'By. Transportasi', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62113000', name: 'By. Pajak (PPh Pasal 21, Denda dan Bunga Pajak)', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62114000', name: 'By. PBB', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62115000', name: 'By. PPh Pasal 23', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },
  { code: '62119000', name: 'By. Umum Lainnya', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6210000', cashFlowCategory: 'OPERATING' },

  // ── 622 Biaya Administrasi ────────────────────────────────────────
  { code: '6220000', name: 'Biaya Administrasi', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: '6200000', cashFlowCategory: 'OPERATING' },
  { code: '62201000', name: 'By. Alat Tulis Kantor', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6220000', cashFlowCategory: 'OPERATING' },
  { code: '62202000', name: 'By. Barang Cetakan', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6220000', cashFlowCategory: 'OPERATING' },
  { code: '62203000', name: 'By. Foto Copy & Jilid', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6220000', cashFlowCategory: 'OPERATING' },
  { code: '62204000', name: 'By. Materai', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6220000', cashFlowCategory: 'OPERATING' },
  { code: '62205000', name: 'By. Keperluan Kantor', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6220000', cashFlowCategory: 'OPERATING' },
  { code: '62206000', name: 'Biaya Penyusutan', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: '6220000', cashFlowCategory: 'OPERATING' },
  { code: '62206100', name: 'By. Penyst. - Gedung', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '62206000', cashFlowCategory: 'OPERATING' },
  { code: '62206200', name: 'By. Penyst. - Kendaraan', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '62206000', cashFlowCategory: 'OPERATING' },
  { code: '62206300', name: 'By. Penyst. - Peralatan Kantor', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '62206000', cashFlowCategory: 'OPERATING' },
  { code: '62206400', name: 'By. Penyst. - Perabot Kantor', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '62206000', cashFlowCategory: 'OPERATING' },
  { code: '62207000', name: 'Biaya Asuransi', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6220000', cashFlowCategory: 'OPERATING' },
  { code: '62209000', name: 'By. Administrasi Lainnya', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '6220000', cashFlowCategory: 'OPERATING' },

  // ═══════════════════════════════════════════════════════════════════
  // 70000000 — PENDAPATAN NON OPERASIONAL
  // ═══════════════════════════════════════════════════════════════════
  { code: '70000000', name: 'Pendapatan Non Operasional', type: 'REVENUE', isHeader: true, isPostable: false, parentCode: null, cashFlowCategory: 'OPERATING' },
  { code: '70100000', name: 'Jasa Giro', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '70000000', cashFlowCategory: 'OPERATING' },
  { code: '70200000', name: 'Laba Penjualan Aset', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '70000000', cashFlowCategory: 'INVESTING' },
  { code: '70300000', name: 'Selisih Pembayaran', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '70000000', cashFlowCategory: 'OPERATING' },
  { code: '70400000', name: '......', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '70000000', cashFlowCategory: 'OPERATING' },
  { code: '70900000', name: 'Pendapatan Lainnya', type: 'REVENUE', isHeader: false, isPostable: true, parentCode: '70000000', cashFlowCategory: 'OPERATING' },

  // ═══════════════════════════════════════════════════════════════════
  // 80000000 — BEBAN NON OPERASIONAL
  // ═══════════════════════════════════════════════════════════════════
  { code: '80000000', name: 'Beban Non Operasional', type: 'EXPENSE', isHeader: true, isPostable: false, parentCode: null, cashFlowCategory: 'OPERATING' },
  { code: '80100000', name: 'Pajak Jasa Giro', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '80000000', cashFlowCategory: 'OPERATING' },
  { code: '80200000', name: 'Rugi Penjualan Aset', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '80000000', cashFlowCategory: 'INVESTING' },
  { code: '80300000', name: 'Selisih Pembayaran', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '80000000', cashFlowCategory: 'OPERATING' },
  { code: '80400000', name: 'Biaya Bunga Pinjaman Bank', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '80000000', cashFlowCategory: 'FINANCING' },
  { code: '80500000', name: 'Beban PPh Final (Pasal 4(2))', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '80000000', cashFlowCategory: 'OPERATING' },
  { code: '80900000', name: 'By. Lainnya', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '80000000', cashFlowCategory: 'OPERATING' },
  { code: '80999900', name: 'Pajak Badan Kini', type: 'EXPENSE', isHeader: false, isPostable: true, parentCode: '80000000', cashFlowCategory: 'OPERATING' },
];


// ═══════════════════════════════════════════════════════════════════
// ACC — Alias kode akun yang sering dipakai di Auto-Journal Engine
// ═══════════════════════════════════════════════════════════════════
export const ACC = {
  // Aset
  KAS_IDR: '12101000',
  BANK_BNI: '12201000',
  BANK_BJB: '12202000',
  PIUTANG_PELANGGAN: '13010000',
  PERSEDIAAN_BARANG: '15010000',
  // PPN Masukan dari tagihan vendor masuk ke akun 22061000 (bukan
  // 16040000 "Pajak Dimuka - PPN Masukan" — itu khusus buat kelebihan PPN
  // Masukan yang belum kekompensasi setelah dinetting lawan PPN Keluaran
  // bulanan, bukan akumulasi PPN Masukan mentah per tagihan vendor).
  PPN_MASUKAN: '22061000',
  PAJAK_DIMUKA_PPH22: '16010000',
  PAJAK_DIMUKA_PPH23: '16020000',
  PAJAK_DIMUKA_PPN_MASUKAN: '16040000',

  // Kewajiban
  UTANG_SUPPLIER: '21010000',
  UANG_MUKA_PELANGGAN: '21020000',
  PPN_KELUARAN: '22062000',
  // Kurang bayar hasil settlement PPN masuk sini dulu (bukan langsung ke
  // Bank) — baru dibayar belakangan lewat Pengeluaran Manual, sama pola
  // akrual→bayar seperti PPh 21/23/25/4(2)/PBB.
  UTANG_PPN: '22060000',

  // Pendapatan
  PENJUALAN_MEDIS: '41010000',
  PENJUALAN_NON_MEDIS: '41020000',
  PENJUALAN_ALKES: '41010000', // backward compat alias
  PENDAPATAN_LAINNYA: '70900000',
  SELISIH_BAYAR_PENDAPATAN: '70300000',

  // HPP
  HPP: '54000000',

  // Beban Usaha
  ANGKUT_PENJUALAN: '61040000',
  BIAYA_GAJI_TUNJANGAN: '61010000',
  BEBAN_GAJI_UMUM: '62101000',

  // Beban Non-Operasional
  SELISIH_BAYAR_BEBAN: '80300000',
  BEBAN_PPH_FINAL: '80500000',

  // Ekuitas
  LABA_BELUM_DIBAGI: '32010000', // counter-account jurnal saldo awal kas/bank

  // Alias lama — backward compat
  UTANG_PPN_KELUARAN: '22062000',
  POTONGAN_PEMBELIAN: '53000000',
  BIAYA_ANGKUT_PEMBELIAN: '52020000',
};

// Akun Akumulasi Penyusutan spesifik per jenis Aset Tetap — 18200000 sendiri
// header (isPostable: false), tidak boleh dijurnal langsung. Tanah sengaja
// tidak ada (tanah tidak disusutkan).
export const AKUMULASI_PENYUSUTAN_BY_ASSET: Record<string, string> = {
  '18102000': '18201000', // Gedung
  '18103000': '18202000', // Kendaraan
  '18104000': '18203000', // Peralatan Kantor
  '18105000': '18204000', // Perabot Kantor
};
