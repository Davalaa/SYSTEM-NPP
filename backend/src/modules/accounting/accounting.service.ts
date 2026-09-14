import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { JournalRefType, AccountType, SalesOrderChannel, Prisma } from '@prisma/client';

// Koneksi database yang dipakai satu operasi jurnal — bisa PrismaService
// biasa (autocommit) atau `tx` dari `$transaction` pemanggil supaya
// jurnalnya benar-benar ikut atomic sama dokumen sumbernya (invoice,
// payment, dst). Lihat createJournal/resolveAccount di bawah.
type Db = PrismaService | Prisma.TransactionClient;
import { PrismaService } from '../../prisma/prisma.service';
import { ACC, DEFAULT_COA, AKUMULASI_PENYUSUTAN_BY_ASSET } from './accounting.constants';
import { OpeningBalanceItemsService } from '../opening-balance-items/opening-balance-items.service';
import type { TaxLiabilityType } from './dto/accrue-tax-liability.dto';

// Item untuk jurnal sederhana (1 debit – 1 credit per baris)
export interface JournalLine {
  debitCode: string;
  creditCode: string;
  amount: number;
  description?: string;
}

// Item ringkas untuk decompose PPN: hanya DPP + taxAmount per item transaksi
export interface TaxableItem {
  subtotal: number;   // DPP (harga before PPN)
  taxAmount: number;  // Nilai PPN
}

@Injectable()
export class AccountingService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly openingBalanceItems: OpeningBalanceItemsService,
  ) {}

  // ═══════════════════════════════════════════════════════════════════
  // Seed default CoA — 153 akun 8-digit hierarkis
  // Termasuk isPostable dan cashFlowCategory
  // ═══════════════════════════════════════════════════════════════════
  async onModuleInit() {
    // 1. Upsert all accounts (without parentId first)
    for (const coa of DEFAULT_COA) {
      await this.prisma.chartOfAccount.upsert({
        where: { code: coa.code },
        update: {
          name: coa.name,
          type: coa.type,
          isHeader: coa.isHeader,
          isPostable: coa.isPostable,
          cashFlowCategory: coa.cashFlowCategory,
        },
        create: {
          code: coa.code,
          name: coa.name,
          type: coa.type,
          isHeader: coa.isHeader,
          isPostable: coa.isPostable,
          cashFlowCategory: coa.cashFlowCategory,
        },
      });
    }

    // 2. Link parents
    const allAccs = await this.prisma.chartOfAccount.findMany();
    const accMap = new Map(allAccs.map((a) => [a.code, a.id]));

    for (const coa of DEFAULT_COA) {
      if (coa.parentCode) {
        const parentId = accMap.get(coa.parentCode);
        if (parentId) {
          await this.prisma.chartOfAccount.update({
            where: { code: coa.code },
            data: { parentId },
          });
        }
      }
    }
  }

  // ─── Chart of Account ─────────────────────────────────────────

  async getCoA() {
    return this.prisma.chartOfAccount.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
      include: { children: { orderBy: { code: 'asc' } } },
    });
  }

  /** Daftar akun Kas & Bank yang isPostable (untuk dropdown payment) */
  async getCashBankAccounts() {
    return this.prisma.chartOfAccount.findMany({
      where: {
        isActive: true,
        isPostable: true,
        code: { startsWith: '12' },
      },
      orderBy: { code: 'asc' },
    });
  }

  /** Daftar akun Saham (Modal Disetor per pemegang saham) untuk Saldo Awal Saham */
  async getShareAccounts() {
    return this.prisma.chartOfAccount.findMany({
      where: {
        isActive: true,
        isPostable: true,
        code: { startsWith: '311' },
      },
      orderBy: { code: 'asc' },
    });
  }

  private async resolveAccount(code: string, db: Db = this.prisma) {
    const acc = await db.chartOfAccount.findUnique({
      where: { code },
    });
    if (!acc)
      throw new NotFoundException(
        `Akun ${code} tidak ditemukan di Chart of Account`,
      );
    return acc;
  }

  // ═══════════════════════════════════════════════════════════════════
  // Core Journal Creator — dengan isPostable Guard
  // ═══════════════════════════════════════════════════════════════════

  async createJournal(params: {
    date: Date;
    description: string;
    refType: JournalRefType;
    refId?: string;
    lines: JournalLine[];
    createdById?: string;
    // Kalau diisi (dari `$transaction(async (tx) => ...)` pemanggil), jurnal
    // ini ikut nempel di transaksi yang sama — jadi kalau ada langkah lain
    // di transaksi itu gagal/rollback, jurnalnya ikut rollback juga (gak ada
    // lagi "invoice tersimpan tapi jurnalnya ketinggalan"). Default: tulis
    // langsung (autocommit) seperti sebelumnya.
    tx?: Prisma.TransactionClient;
  }) {
    const { date, description, refType, refId, lines, createdById, tx } = params;
    const db: Db = tx ?? this.prisma;

    if (lines.length === 0) {
      throw new Error('Journal harus memiliki minimal 1 baris');
    }

    // ── Guard 1: setiap baris harus punya amount > 0 ─────────────────────────
    for (const line of lines) {
      if (line.amount <= 0) {
        throw new Error(
          `Journal line tidak valid: amount harus > 0, dapat ${line.amount} (debit: ${line.debitCode}, credit: ${line.creditCode})`,
        );
      }
    }

    // ── Guard 2: Total Debit = Total Kredit ────────────────────
    const totalDebit = lines.reduce((sum, l) => sum + l.amount, 0);
    const totalCredit = lines.reduce((sum, l) => sum + l.amount, 0);
    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new Error(
        `Journal tidak balance: total debit ${totalDebit} ≠ total kredit ${totalCredit}. ` +
          `Selisih: ${Math.abs(totalDebit - totalCredit)}`,
      );
    }

    const resolvedLines = await Promise.all(
      lines.map(async (line) => {
        const debit = await this.resolveAccount(line.debitCode, db);
        const credit = await this.resolveAccount(line.creditCode, db);

        // ── Guard 3: isPostable Check ──────────────────────────
        if (!debit.isPostable) {
          throw new BadRequestException(
            `Akun ${debit.code} "${debit.name}" adalah akun grup/header (isPostable=false). ` +
            `Tidak boleh dijurnal. Gunakan sub-akun detail.`,
          );
        }
        if (!credit.isPostable) {
          throw new BadRequestException(
            `Akun ${credit.code} "${credit.name}" adalah akun grup/header (isPostable=false). ` +
            `Tidak boleh dijurnal. Gunakan sub-akun detail.`,
          );
        }

        return {
          debitAccountId: debit.id,
          creditAccountId: credit.id,
          amount: line.amount,
          description: line.description,
        };
      }),
    );

    return db.journalEntry.create({
      data: {
        date,
        description,
        refType,
        refId,
        createdById,
        lines: { create: resolvedLines },
      },
      include: {
        lines: {
          include: {
            debitAccount: true,
            creditAccount: true,
          },
        },
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  // Auto-Journal Triggers
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Customer Invoice terbit → pengakuan pendapatan (accrual basis)
   * Diskon = Net Method (langsung mengurangi pendapatan)
   * Ongkir = tergantung channel (REGULER→61040000, INAPROC→70900000)
   *
   * Dr Piutang Pelanggan = subtotal - discount + tax + shippingCost
   * Cr Penjualan Alkes   = subtotal - discount (Net Method)
   * Cr PPN Keluaran      = tax
   * Cr Ongkir (conditional) = shippingCost
   */
  async journalInvoiceCreated(
    invoiceId: string,
    items: TaxableItem[],
    options?: {
      channel?: SalesOrderChannel;
      shippingCost?: number;
      discount?: number;
      globalTax?: number;
      createdById?: string;
      tx?: Prisma.TransactionClient;
    },
  ) {
    const dpp = items.reduce((sum, item) => sum + item.subtotal, 0);
    const totalTax =
      items.reduce((sum, item) => sum + item.taxAmount, 0) + (options?.globalTax ?? 0);
    const shippingCost = options?.shippingCost ?? 0;
    const discount = options?.discount ?? 0;
    const channel = options?.channel ?? 'REGULER';

    // Piutang = DPP - Diskon + PPN + Ongkir
    const piutang = dpp - discount + totalTax + shippingCost;
    if (piutang <= 0) {
      throw new Error(
        `journalInvoiceCreated: piutang harus > 0, dapat ${piutang}`,
      );
    }

    const netRevenue = dpp - discount;

    const lines: JournalLine[] = [];

    // Baris 1: Dr Piutang / Cr Pendapatan = Net Revenue
    if (netRevenue > 0) {
      lines.push({
        debitCode: ACC.PIUTANG_PELANGGAN,
        creditCode: ACC.PENJUALAN_ALKES,
        amount: netRevenue,
        description: `DPP penjualan (net diskon) - Invoice #${invoiceId}`,
      });
    }

    // Baris 2: Dr Piutang / Cr PPN Keluaran = PPN
    if (totalTax > 0) {
      lines.push({
        debitCode: ACC.PIUTANG_PELANGGAN,
        creditCode: ACC.PPN_KELUARAN,
        amount: totalTax,
        description: `PPN Keluaran 11% - Invoice #${invoiceId}`,
      });
    }

    // Baris 3: Dr Piutang / Cr Ongkir (tergantung channel)
    if (shippingCost > 0) {
      const shippingAccount = channel === 'INAPROC'
        ? ACC.PENDAPATAN_LAINNYA   // 70900000 — Pendapatan Lainnya
        : ACC.ANGKUT_PENJUALAN;    // 61040000 — By. Angkut Penjualan

      lines.push({
        debitCode: ACC.PIUTANG_PELANGGAN,
        creditCode: shippingAccount,
        amount: shippingCost,
        description: `Ongkir ${channel} - Invoice #${invoiceId}`,
      });
    }

    return this.createJournal({
      date: new Date(),
      description: `Penjualan - Invoice #${invoiceId} (DPP: ${dpp}, Diskon: ${discount}, PPN: ${totalTax}, Ongkir: ${shippingCost}, Channel: ${channel})`,
      refType: 'INVOICE',
      refId: invoiceId,
      lines,
      createdById: options?.createdById,
      tx: options?.tx,
    });
  }

  /** Invoice terbit, barang keluar → HPP (D) vs Persediaan Barang (K) */
  async journalCogsRecognized(
    invoiceId: string,
    amount: number,
    createdById?: string,
    tx?: Prisma.TransactionClient,
  ) {
    if (amount <= 0) return null;

    return this.createJournal({
      date: new Date(),
      description: `HPP - Invoice #${invoiceId}`,
      refType: 'INVOICE',
      refId: invoiceId,
      // Dr HPP (59000000) / Cr Persediaan Barang Dagang (15010000)
      lines: [{ debitCode: ACC.HPP, creditCode: ACC.PERSEDIAAN_BARANG, amount }],
      createdById,
      tx,
    });
  }

  /**
   * Customer bayar invoice → Kas/Bank spesifik (D) vs Piutang Pelanggan (K)
   * cashBankAccountCode: kode akun bank spesifik (12101000, 12201000, dll)
   *
   * pphWithheld: kalau customer motong PPh 22/23 langsung dari pembayaran
   * (mis. proyek pemerintah), selisihnya dijurnal juga sebagai
   * Dr Pajak Dimuka PPh 22/23 / Cr Piutang Pelanggan — supaya piutangnya
   * lunas penuh walau kas yang masuk lebih sedikit dari total tagihan.
   */
  async journalPaymentReceived(
    paymentId: string,
    amount: number,
    cashBankAccountCode?: string,
    createdById?: string,
    tx?: Prisma.TransactionClient,
    pphWithheld?: { type: 'PPH_22' | 'PPH_23'; amount: number },
  ) {
    const bankCode = cashBankAccountCode || ACC.BANK_BNI;

    const lines: JournalLine[] = [];
    if (amount > 0) {
      // Dr Bank Spesifik / Cr Piutang Pelanggan
      lines.push({ debitCode: bankCode, creditCode: ACC.PIUTANG_PELANGGAN, amount });
    }
    if (pphWithheld && pphWithheld.amount > 0) {
      const dimukaCode =
        pphWithheld.type === 'PPH_22' ? ACC.PAJAK_DIMUKA_PPH22 : ACC.PAJAK_DIMUKA_PPH23;
      lines.push({
        debitCode: dimukaCode,
        creditCode: ACC.PIUTANG_PELANGGAN,
        amount: pphWithheld.amount,
        description: `Dipotong ${pphWithheld.type.replace('_', ' ')} - Payment #${paymentId}`,
      });
    }

    return this.createJournal({
      date: new Date(),
      description: `Pembayaran diterima - Payment #${paymentId}`,
      refType: 'PAYMENT',
      refId: paymentId,
      lines,
      createdById,
      tx,
    });
  }

  /**
   * Vendor Bill dibuat → Net Method:
   *   Dr Persediaan  = Subtotal - Diskon (Net)
   *   Dr PPN Masukan = PPN
   *   Cr Utang Supplier = Grand Total
   */
  async journalVendorBillCreated(
    billId: string,
    items: TaxableItem[],
    options?: {
      discount?: number;
      createdById?: string;
      tx?: Prisma.TransactionClient;
    },
  ) {
    const dpp = items.reduce((sum, item) => sum + item.subtotal, 0);
    const totalTax = items.reduce((sum, item) => sum + item.taxAmount, 0);
    const discount = options?.discount ?? 0;

    const netCost = dpp - discount; // Net Method: harga perolehan bersih
    const grandTotal = netCost + totalTax;

    if (grandTotal <= 0) {
      throw new Error(
        `journalVendorBillCreated: grandTotal harus > 0, dapat ${grandTotal}`,
      );
    }

    const lines: JournalLine[] = [
      {
        // Dr Persediaan Barang Dagang (15010000) / Cr Utang Supplier (21010000) = Net Cost
        debitCode: ACC.PERSEDIAAN_BARANG,
        creditCode: ACC.UTANG_SUPPLIER,
        amount: netCost,
        description: `Pembelian barang (net diskon) - Vendor Bill #${billId}`,
      },
    ];

    // Baris PPN Masukan hanya jika ada PPN
    if (totalTax > 0) {
      lines.push({
        // Dr PPN Masukan (22061000) / Cr Utang Supplier (21010000) = PPN
        debitCode: ACC.PPN_MASUKAN,
        creditCode: ACC.UTANG_SUPPLIER,
        amount: totalTax,
        description: `PPN Masukan 11% - Vendor Bill #${billId}`,
      });
    }

    return this.createJournal({
      date: new Date(),
      description: `Pembelian - Vendor Bill #${billId} (DPP: ${dpp}, Diskon: ${discount}, PPN: ${totalTax})`,
      refType: 'VENDOR_BILL',
      refId: billId,
      lines,
      createdById: options?.createdById,
      tx: options?.tx,
    });
  }

  /**
   * Bayar vendor → Utang Supplier (D) vs Bank spesifik (K)
   * cashBankAccountCode: kode akun bank spesifik
   */
  async journalVendorPaymentMade(
    vpId: string,
    amount: number,
    cashBankAccountCode?: string,
    createdById?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const bankCode = cashBankAccountCode || ACC.BANK_BNI;

    return this.createJournal({
      date: new Date(),
      description: `Pembayaran ke vendor - #${vpId}`,
      refType: 'VENDOR_PAYMENT',
      refId: vpId,
      // Dr Utang Supplier (21010000) / Cr Bank Spesifik
      lines: [{ debitCode: ACC.UTANG_SUPPLIER, creditCode: bankCode, amount }],
      createdById,
      tx,
    });
  }

  /**
   * Bikin jurnal PEMBALIK untuk semua JournalEntry yang match refType+refId
   * tertentu — dipakai saat dokumen sumbernya dibatalkan (mis. Invoice/
   * Vendor Bill di-cancel setelah sempat terbit & terjurnal).
   *
   * Journal ASLI tidak diedit/dihapus (append-only, standar double-entry
   * bookkeeping — biar riwayatnya tetap utuh buat audit) — sebagai ganti,
   * dibuat entry BARU per baris dengan Dr/Cr ditukar persis, nominal sama.
   *
   * Idempotent: kalau sudah pernah dibalik sebelumnya untuk refType+refId
   * yang sama, tidak dibalik dua kali (dideteksi dari prefix deskripsi
   * "Pembalikan -").
   */
  async reverseJournalsByRef(
    refType: JournalRefType,
    refId: string,
    reason: string,
    createdById?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const db: Db = tx ?? this.prisma;
    const [originals, alreadyReversed] = await Promise.all([
      db.journalEntry.findMany({
        where: {
          refType,
          refId,
          NOT: { description: { startsWith: 'Pembalikan -' } },
        },
        include: {
          lines: { include: { debitAccount: true, creditAccount: true } },
        },
      }),
      db.journalEntry.findFirst({
        where: { refType, refId, description: { startsWith: 'Pembalikan -' } },
      }),
    ]);

    if (originals.length === 0 || alreadyReversed) return [];

    const results: Awaited<ReturnType<typeof this.createJournal>>[] = [];
    for (const original of originals) {
      const lines: JournalLine[] = original.lines.map((l) => ({
        debitCode: l.creditAccount.code, // sengaja ditukar — ini pembalik
        creditCode: l.debitAccount.code,
        amount: Number(l.amount),
        description: l.description ? `Pembalikan - ${l.description}` : undefined,
      }));

      results.push(
        await this.createJournal({
          date: new Date(),
          description: `Pembalikan - ${original.description} (${reason})`,
          refType,
          refId,
          lines,
          createdById,
          tx,
        }),
      );
    }
    return results;
  }

  /**
   * Saldo awal kas/bank per akun — dijurnal sungguhan ke GL (bukan angka
   * tempelan di Neraca lagi), supaya muncul benar di Buku Besar per akun
   * bank dan otomatis terekonsiliasi di Laporan Arus Kas.
   *
   * Dr {akun bank} / Cr Laba Belum Dibagi (32010000) — saldo awal migrasi
   * diperlakukan sebagai akumulasi laba dari sebelum sistem ini dipakai.
   *
   * Idempotent: jurnal lama untuk akun bank ini (refType OPENING_BALANCE,
   * refId = ChartOfAccount.id bank tsb) dihapus dulu sebelum bikin yang baru,
   * supaya edit ulang saldo awal tidak menumpuk jurnal duplikat. amount <= 0
   * berarti "kosongkan" — jurnal lama dihapus, tidak ada jurnal baru dibuat.
   */
  async journalOpeningBalanceCash(
    bankAccountCode: string,
    amount: number,
    asOfDate: Date,
    createdById?: string,
    tx?: Prisma.TransactionClient,
  ) {
    // Hapus-lalu-bikin-ulang ini WAJIB atomic satu sama lain — kalau
    // createJournal gagal setelah delete berhasil (kode akun salah, guard
    // isPostable, dll), saldo awal lama sudah lenyap tanpa penggantinya
    // (understate kas/ekuitas secara diam-diam). Kalau caller kasih `tx`
    // (mis. dari loop setCashAccounts), delete+create ini ikut jadi bagian
    // dari transaksi yang lebih besar itu — kalau enggak, bikin transaksi
    // sendiri di sini supaya tetap atomic.
    const run = async (db: Prisma.TransactionClient) => {
      const bankAccount = await this.resolveAccount(bankAccountCode, db);

      const existing = await db.journalEntry.findFirst({
        where: { refType: 'OPENING_BALANCE', refId: bankAccount.id },
      });
      if (existing) {
        await db.journalEntry.delete({ where: { id: existing.id } });
      }

      if (amount <= 0) return null;

      return this.createJournal({
        date: asOfDate,
        description: `Saldo Awal - ${bankAccount.name}`,
        refType: 'OPENING_BALANCE',
        refId: bankAccount.id,
        lines: [
          {
            debitCode: bankAccountCode,
            creditCode: ACC.LABA_BELUM_DIBAGI,
            amount,
            description: `Saldo awal - ${bankAccount.name}`,
          },
        ],
        createdById,
        tx: db,
      });
    };

    if (tx) return run(tx);
    return this.prisma.$transaction((innerTx) => run(innerTx));
  }

  /**
   * Saldo awal modal saham per pemegang saham — dijurnal sungguhan ke GL,
   * pola sama seperti journalOpeningBalanceCash tapi arah kebalik karena
   * Saham adalah akun ekuitas (bertambah di sisi kredit):
   *
   * Dr Laba Belum Dibagi (32010000) / Cr {akun Saham} — modal disetor yang
   * sudah ada sebelum sistem ini dipakai diperlakukan sebagai pengurang
   * saldo laba akumulasi generik, sama seperti pola opening balance lainnya.
   *
   * Idempotent: jurnal lama untuk akun saham ini (refType OPENING_BALANCE,
   * refId = ChartOfAccount.id saham tsb) dihapus dulu sebelum bikin yang baru.
   */
  async journalOpeningBalanceShare(
    shareAccountCode: string,
    amount: number,
    asOfDate: Date,
    createdById?: string,
    tx?: Prisma.TransactionClient,
  ) {
    // Sama alasannya kayak journalOpeningBalanceCash di atas.
    const run = async (db: Prisma.TransactionClient) => {
      const shareAccount = await this.resolveAccount(shareAccountCode, db);

      const existing = await db.journalEntry.findFirst({
        where: { refType: 'OPENING_BALANCE', refId: shareAccount.id },
      });
      if (existing) {
        await db.journalEntry.delete({ where: { id: existing.id } });
      }

      if (amount <= 0) return null;

      return this.createJournal({
        date: asOfDate,
        description: `Saldo Awal - ${shareAccount.name}`,
        refType: 'OPENING_BALANCE',
        refId: shareAccount.id,
        lines: [
          {
            debitCode: ACC.LABA_BELUM_DIBAGI,
            creditCode: shareAccountCode,
            amount,
            description: `Saldo awal - ${shareAccount.name}`,
          },
        ],
        createdById,
        tx: db,
      });
    };

    if (tx) return run(tx);
    return this.prisma.$transaction((innerTx) => run(innerTx));
  }

  /**
   * Aset Tetap dibeli baru → Dr Akun Aset (sesuai jenis) / Cr Bank spesifik
   * (fallback Bank BNI)
   */
  async journalFixedAssetPurchase(
    assetId: string,
    accountCode: string,
    amount: number,
    assetName: string,
    date: Date,
    createdById?: string,
    cashBankAccountCode?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const bankCode = cashBankAccountCode || ACC.BANK_BNI;

    return this.createJournal({
      date,
      description: `Pembelian Aset Tetap - ${assetName}`,
      refType: 'FIXED_ASSET',
      refId: assetId,
      lines: [{ debitCode: accountCode, creditCode: bankCode, amount }],
      createdById,
      tx,
    });
  }

  /**
   * Aset Tetap lama (sudah ada sebelum sistem ini dipakai) → dijurnal sebagai
   * saldo awal, sama pola dengan journalOpeningBalanceCash:
   *   Dr Akun Aset (harga perolehan penuh)
   *     Cr Akumulasi Penyusutan (kalau ada penyusutan sebelum cut-off)
   *     Cr Laba Belum Dibagi (sisa/nilai buku bersih)
   */
  async journalFixedAssetOpeningBalance(
    assetId: string,
    accountCode: string,
    acquisitionCost: number,
    initialAccumulatedDepreciation: number,
    assetName: string,
    date: Date,
    createdById?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const lines: JournalLine[] = [];

    // Tanah tidak punya akun Akumulasi Penyusutan sendiri (tanah tidak
    // disusutkan) — kalau tetap ada nilai penyusutan yang diinput untuk
    // Tanah, abaikan seluruhnya (bukan cuma baris jurnalnya) supaya total
    // Dr aset tetap sama dengan acquisitionCost penuh.
    const depreciationAccount = AKUMULASI_PENYUSUTAN_BY_ASSET[accountCode];
    const appliedDepreciation = depreciationAccount ? initialAccumulatedDepreciation : 0;
    const netBookValue = acquisitionCost - appliedDepreciation;

    if (appliedDepreciation > 0) {
      lines.push({
        debitCode: accountCode,
        creditCode: depreciationAccount,
        amount: appliedDepreciation,
        description: `Akumulasi penyusutan awal - ${assetName}`,
      });
    }
    if (netBookValue > 0) {
      lines.push({
        debitCode: accountCode,
        creditCode: ACC.LABA_BELUM_DIBAGI,
        amount: netBookValue,
        description: `Saldo awal aset tetap (nilai buku) - ${assetName}`,
      });
    }

    return this.createJournal({
      date,
      description: `Saldo Awal Aset Tetap - ${assetName}`,
      refType: 'FIXED_ASSET',
      refId: assetId,
      lines,
      createdById,
      tx,
    });
  }

  /**
   * Close with Adjustment — jurnal selisih bayar otomatis
   * Jika remainingAmount > 0 (kurang bayar):
   *   Dr Selisih Pembayaran Beban (80300000) / Cr Piutang Pelanggan (13010000)
   * Jika remainingAmount < 0 (lebih bayar):
   *   Dr Piutang Pelanggan (13010000) / Cr Selisih Pembayaran Pendapatan (70300000)
   */
  async journalCloseWithAdjustment(
    invoiceId: string,
    remainingAmount: number,
    createdById?: string,
  ) {
    if (remainingAmount === 0) return null;

    const absAmount = Math.abs(remainingAmount);

    const lines: JournalLine[] = [];
    if (remainingAmount > 0) {
      // Kurang bayar → beban
      lines.push({
        debitCode: ACC.SELISIH_BAYAR_BEBAN,
        creditCode: ACC.PIUTANG_PELANGGAN,
        amount: absAmount,
        description: `Selisih kurang bayar - Invoice #${invoiceId}`,
      });
    } else {
      // Lebih bayar → pendapatan
      lines.push({
        debitCode: ACC.PIUTANG_PELANGGAN,
        creditCode: ACC.SELISIH_BAYAR_PENDAPATAN,
        amount: absAmount,
        description: `Selisih lebih bayar - Invoice #${invoiceId}`,
      });
    }

    return this.createJournal({
      date: new Date(),
      description: `Penyesuaian selisih bayar - Invoice #${invoiceId} (selisih: ${remainingAmount})`,
      refType: 'MANUAL',
      refId: invoiceId,
      lines,
      createdById,
    });
  }

  /**
   * Close Government Project — invoice proyek pemerintah yang PPN-nya
   * dipungut dan PPh-nya dipotong langsung oleh bendahara (tidak pernah
   * cair sebagai kas ke perusahaan, tapi liability/kreditnya tetap lunas):
   *   Dr PPN Keluaran (22062000)                          / Cr Piutang Pelanggan (13010000)
   *   Dr Pajak Dibayar Dimuka PPh 22/23 (16010000/16020000) / Cr Piutang Pelanggan   ← PPh 22/23 (tidak final, jadi kredit pajak/aset)
   *   Dr Beban PPh Final (80500000)                        / Cr Piutang Pelanggan   ← PPh 4(2) (final, jadi beban)
   * Kas riil yang diterima (DPP - PPh) dicatat terpisah lewat Payment biasa
   * SEBELUM aksi ini dipanggil — method ini cuma menutup sisa piutang non-kas.
   */
  async journalCloseGovernmentProject(
    invoiceId: string,
    ppnWithheldAmount: number,
    pphArticle: 'PPH22' | 'PPH23' | 'PPH4A2',
    pphWithheldAmount: number,
    createdById?: string,
  ) {
    const pphAccountCode =
      pphArticle === 'PPH22'
        ? ACC.PAJAK_DIMUKA_PPH22
        : pphArticle === 'PPH23'
          ? ACC.PAJAK_DIMUKA_PPH23
          : ACC.BEBAN_PPH_FINAL;

    const lines: JournalLine[] = [];
    if (ppnWithheldAmount > 0) {
      lines.push({
        debitCode: ACC.PPN_KELUARAN,
        creditCode: ACC.PIUTANG_PELANGGAN,
        amount: ppnWithheldAmount,
        description: `PPN dipungut bendahara pemerintah - Invoice #${invoiceId}`,
      });
    }
    if (pphWithheldAmount > 0) {
      lines.push({
        debitCode: pphAccountCode,
        creditCode: ACC.PIUTANG_PELANGGAN,
        amount: pphWithheldAmount,
        description: `${pphArticle} dipotong bendahara pemerintah - Invoice #${invoiceId}`,
      });
    }

    if (lines.length === 0) return null;

    return this.createJournal({
      date: new Date(),
      description: `Penutupan proyek pemerintah - Invoice #${invoiceId} (PPN ${ppnWithheldAmount} + ${pphArticle} ${pphWithheldAmount})`,
      refType: 'MANUAL',
      refId: invoiceId,
      lines,
      createdById,
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  // Penyetoran/Kompensasi PPN Bulanan — netting PPN Masukan (22061000)
  // vs PPN Keluaran (22062000) per periode (SPT Masa PPN).
  // ═══════════════════════════════════════════════════════════════════

  /** Jumlah debit dan kredit mentah ke sebuah akun dalam rentang tanggal (atau sepanjang waktu kalau from/to kosong) — TANPA pembalikan tanda berdasar tipe akun, karena PPN Masukan (LIABILITY di COA) justru dipakai sebagai akun kontra yang bertambah lewat debit. */
  private async rawAccountMovement(code: string, from?: Date, to?: Date) {
    const account = await this.resolveAccount(code);
    const dateFilter =
      from || to
        ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
        : {};
    const [debitAgg, creditAgg] = await Promise.all([
      this.prisma.journalEntryLine.aggregate({
        where: { debitAccountId: account.id, journalEntry: dateFilter },
        _sum: { amount: true },
      }),
      this.prisma.journalEntryLine.aggregate({
        where: { creditAccountId: account.id, journalEntry: dateFilter },
        _sum: { amount: true },
      }),
    ]);
    return {
      debit: Number(debitAgg._sum.amount ?? 0),
      credit: Number(creditAgg._sum.amount ?? 0),
    };
  }

  /**
   * Hitung (tanpa posting) berapa PPN kurang/lebih bayar untuk sebuah periode.
   * - PPN Masukan periode ini dipakai duluan buat nutup PPN Keluaran.
   * - Kalau masih kurang, dipakai dulu sisa Pajak Dibayar Dimuka dari periode
   *   sebelumnya, baru sisanya (kalau masih ada) jadi kurang bayar kas.
   * - Kalau PPN Masukan periode ini lebih besar dari PPN Keluaran, kelebihannya
   *   ditambahkan ke Pajak Dibayar Dimuka (dibawa ke periode berikutnya).
   */
  async previewPpnSettlement(month: number, year: number) {
    const periodStart = new Date(year, month - 1, 1);
    const periodEnd = new Date(year, month, 0, 23, 59, 59, 999);
    const beforePeriod = new Date(periodStart.getTime() - 1);

    const [masukanMove, keluaranMove, dimukaMove] = await Promise.all([
      this.rawAccountMovement(ACC.PPN_MASUKAN, periodStart, periodEnd),
      this.rawAccountMovement(ACC.PPN_KELUARAN, periodStart, periodEnd),
      this.rawAccountMovement(ACC.PAJAK_DIMUKA_PPN_MASUKAN, undefined, beforePeriod),
    ]);

    const ppnMasukanInPeriod = masukanMove.debit - masukanMove.credit;
    const ppnKeluaranInPeriod = keluaranMove.credit - keluaranMove.debit;
    const pajakDimukaCarriedForward = dimukaMove.debit - dimukaMove.credit;

    const usedFromMasukan = Math.max(0, Math.min(ppnMasukanInPeriod, ppnKeluaranInPeriod));
    const excessMasukan = Math.max(0, ppnMasukanInPeriod - ppnKeluaranInPeriod);
    let remaining = Math.max(0, ppnKeluaranInPeriod - usedFromMasukan);

    const usedFromDimuka = Math.max(0, Math.min(pajakDimukaCarriedForward, remaining));
    remaining = Math.max(0, remaining - usedFromDimuka);

    return {
      month,
      year,
      ppnMasukanInPeriod,
      ppnKeluaranInPeriod,
      pajakDimukaCarriedForward,
      usedFromMasukan,
      usedFromDimuka,
      kurangBayar: remaining,
      lebihBayar: excessMasukan,
    };
  }

  /** Posting jurnal penyetoran/kompensasi PPN — menghitung ULANG di server (tidak percaya angka dari client) supaya tidak bisa dimanipulasi/stale. */
  /**
   * Settlement PPN — cuma netting Masukan vs Keluaran, TIDAK langsung bayar.
   * Kurang bayar dipindah ke Utang PPN (22060000, lihat ACC.UTANG_PPN) dan
   * baru dilunasi belakangan lewat Pengeluaran Manual (Dr Utang PPN / Cr
   * Bank) — sama pola akrual→bayar seperti pajak lainnya, supaya settlement
   * (kapan kewajiban diketahui) terpisah dari pembayaran (kapan kas keluar).
   */
  async confirmPpnSettlement(
    month: number,
    year: number,
    opts: { buktiSetorNo?: string; note?: string },
    createdById?: string,
  ) {
    const preview = await this.previewPpnSettlement(month, year);

    const periodLabel = `${month}/${year}`;
    const buktiSuffix = opts.buktiSetorNo ? ` - Bukti Setor ${opts.buktiSetorNo}` : '';
    const lines: JournalLine[] = [];

    if (preview.usedFromMasukan > 0.01) {
      lines.push({
        debitCode: ACC.PPN_KELUARAN,
        creditCode: ACC.PPN_MASUKAN,
        amount: preview.usedFromMasukan,
        description: `Netting PPN Masukan vs Keluaran - Periode ${periodLabel}`,
      });
    }
    if (preview.usedFromDimuka > 0.01) {
      lines.push({
        debitCode: ACC.PPN_KELUARAN,
        creditCode: ACC.PAJAK_DIMUKA_PPN_MASUKAN,
        amount: preview.usedFromDimuka,
        description: `Pemakaian Pajak Dibayar Dimuka PPN Masukan - Periode ${periodLabel}`,
      });
    }
    if (preview.kurangBayar > 0.01) {
      lines.push({
        debitCode: ACC.PPN_KELUARAN,
        creditCode: ACC.UTANG_PPN,
        amount: preview.kurangBayar,
        description: `Kurang bayar PPN - Periode ${periodLabel}${buktiSuffix}`,
      });
    }
    if (preview.lebihBayar > 0.01) {
      lines.push({
        debitCode: ACC.PAJAK_DIMUKA_PPN_MASUKAN,
        creditCode: ACC.PPN_MASUKAN,
        amount: preview.lebihBayar,
        description: `Kompensasi lebih bayar PPN ke periode berikutnya - Periode ${periodLabel}`,
      });
    }

    if (lines.length === 0) {
      throw new BadRequestException(
        'Tidak ada PPN Masukan/Keluaran yang perlu di-settle untuk periode ini',
      );
    }

    return this.createJournal({
      date: new Date(),
      description: `Penyetoran/Kompensasi PPN - Periode ${periodLabel}${opts.note ? ` — ${opts.note}` : ''}${buktiSuffix}`,
      refType: 'MANUAL',
      lines,
      createdById,
    });
  }

  /**
   * Riwayat semua penyetoran/kompensasi PPN yang pernah diproses — dicari
   * dari deskripsi jurnal (bukan refType/refId khusus, karena settlement ini
   * periodik, bukan terikat 1 dokumen) supaya admin bisa lihat histori tanpa
   * bongkar Buku Besar umum satu-satu.
   */
  async getPpnSettlementHistory() {
    return this.prisma.journalEntry.findMany({
      where: { description: { startsWith: 'Penyetoran/Kompensasi PPN' } },
      orderBy: { date: 'desc' },
      include: {
        lines: {
          include: {
            debitAccount: { select: { code: true, name: true } },
            creditAccount: { select: { code: true, name: true } },
          },
        },
        createdBy: { select: { id: true, name: true } },
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  // Pengakuan Kewajiban Pajak (akrual) — PPh 21/23/25/4(2) & PBB yang
  // dihitung manual oleh finance (cek Coretax dulu) sebelum dibayar.
  // Pembayarannya SENDIRI tetap lewat Pengeluaran Manual yang sudah ada
  // (Dr Utang Pajak / Cr Bank) — method ini cuma bikin pengakuan awalnya
  // supaya saldo Utang Pajak tidak minus (di-kredit dulu di sini, baru
  // di-debit pas dibayar, jadi otomatis balik ke nol).
  //
  // `debitCode` BUKAN selalu akun beban — untuk PPH_21/23/4(2)/PBB memang
  // beban (pajak final/pajak pihak lain, gak bisa dikreditkan), tapi untuk
  // PPH_25 debitnya ke Pajak Dimuka PPh 25 (16030000, AKUN ASET) karena
  // angsuran PPh 25 itu prepayment yang nanti dipakai netting di Settlement
  // Tahunan PPh Badan — bukan beban final.
  // ═══════════════════════════════════════════════════════════════════
  private static readonly TAX_LIABILITY_ACCOUNTS: Record<
    TaxLiabilityType,
    { debitCode: string; liabilityCode: string; label: string }
  > = {
    PPH_21: { debitCode: '62113000', liabilityCode: '22010000', label: 'PPh Pasal 21' },
    PPH_23: { debitCode: '62115000', liabilityCode: '22020000', label: 'PPh Pasal 23' },
    PPH_25: { debitCode: '16030000', liabilityCode: '22040000', label: 'PPh Pasal 25' },
    PPH_4A2: { debitCode: '80500000', liabilityCode: '22030000', label: 'PPh Pasal 4(2)' },
    PBB: { debitCode: '62114000', liabilityCode: '22070000', label: 'PBB' },
  };

  async accrueTaxLiability(
    taxType: TaxLiabilityType,
    amount: number,
    note?: string,
    createdById?: string,
  ) {
    const mapping = AccountingService.TAX_LIABILITY_ACCOUNTS[taxType];
    return this.createJournal({
      date: new Date(),
      description: `Pengakuan Kewajiban Pajak - ${mapping.label} - ${amount}${note ? ` — ${note}` : ''}`,
      refType: 'MANUAL',
      lines: [
        {
          debitCode: mapping.debitCode,
          creditCode: mapping.liabilityCode,
          amount,
          description: `Pengakuan kewajiban ${mapping.label}${note ? ` - ${note}` : ''}`,
        },
      ],
      createdById,
    });
  }

  /** Riwayat semua pengakuan kewajiban pajak (akrual) yang pernah dicatat. */
  async getTaxLiabilityHistory() {
    return this.prisma.journalEntry.findMany({
      where: { description: { startsWith: 'Pengakuan Kewajiban Pajak' } },
      orderBy: { date: 'desc' },
      include: {
        lines: {
          include: {
            debitAccount: { select: { code: true, name: true } },
            creditAccount: { select: { code: true, name: true } },
          },
        },
        createdBy: { select: { id: true, name: true } },
      },
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  // Settlement Tahunan PPh Badan — Pajak Kini (dihitung finance di luar
  // sistem, sesuai SPT Tahunan) dikurangi kredit Pajak Dimuka PPh 22/23/25
  // sampai nol; sisanya (kalau masih ada) jadi PPh 29 kurang bayar di Utang
  // Pajak Pasal 29 — dibayar lewat tombol Bayar (Pengeluaran Manual) yang
  // sudah ada. Pola ini meniru confirmPpnSettlement, bedanya di sini "Pajak
  // Kini" adalah input manual (bukan hasil hitung otomatis dari laba),
  // karena pajak final yang disetor ke DJP mengikuti koreksi fiskal yang
  // tidak bisa didekati akurat cuma dari laba akuntansi.
  // ═══════════════════════════════════════════════════════════════════

  async previewAnnualTaxSettlement(year: number, pajakKini: number) {
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);
    const trialBalance = await this.getTrialBalance({ to: yearEnd });
    const getBal = (code: string) =>
      Math.max(0, trialBalance.find((a) => a.code === code)?.balance || 0);

    const creditPph22 = getBal(ACC.PAJAK_DIMUKA_PPH22);
    const creditPph23 = getBal(ACC.PAJAK_DIMUKA_PPH23);
    const creditPph25 = getBal('16030000');

    let remaining = Math.max(0, pajakKini);
    const usedPph22 = Math.min(creditPph22, remaining);
    remaining -= usedPph22;
    const usedPph23 = Math.min(creditPph23, remaining);
    remaining -= usedPph23;
    const usedPph25 = Math.min(creditPph25, remaining);
    remaining -= usedPph25;

    const totalUsed = usedPph22 + usedPph23 + usedPph25;
    const kurangBayar = remaining;
    const sisaKreditTidakTerpakai = creditPph22 + creditPph23 + creditPph25 - totalUsed;

    return {
      year,
      pajakKini,
      creditPph22,
      creditPph23,
      creditPph25,
      usedPph22,
      usedPph23,
      usedPph25,
      totalUsed,
      kurangBayar,
      sisaKreditTidakTerpakai,
    };
  }

  async confirmAnnualTaxSettlement(
    year: number,
    pajakKini: number,
    note?: string,
    createdById?: string,
  ) {
    if (pajakKini <= 0) {
      throw new BadRequestException('Pajak Kini harus lebih besar dari 0');
    }

    const existing = await this.prisma.journalEntry.findFirst({
      where: { description: { startsWith: `Settlement PPh Badan Tahunan - Tahun ${year}` } },
    });
    if (existing) {
      throw new BadRequestException(`Settlement PPh Badan untuk tahun ${year} sudah pernah diproses`);
    }

    const preview = await this.previewAnnualTaxSettlement(year, pajakKini);
    const yearLabel = `Tahun ${year}`;
    const lines: JournalLine[] = [
      {
        debitCode: '80999900',
        creditCode: '22080000',
        amount: pajakKini,
        description: `Pengakuan Pajak Kini - ${yearLabel}`,
      },
    ];

    if (preview.usedPph22 > 0.01) {
      lines.push({
        debitCode: '22080000',
        creditCode: ACC.PAJAK_DIMUKA_PPH22,
        amount: preview.usedPph22,
        description: `Pemakaian Pajak Dimuka PPh 22 - ${yearLabel}`,
      });
    }
    if (preview.usedPph23 > 0.01) {
      lines.push({
        debitCode: '22080000',
        creditCode: ACC.PAJAK_DIMUKA_PPH23,
        amount: preview.usedPph23,
        description: `Pemakaian Pajak Dimuka PPh 23 - ${yearLabel}`,
      });
    }
    if (preview.usedPph25 > 0.01) {
      lines.push({
        debitCode: '22080000',
        creditCode: '16030000',
        amount: preview.usedPph25,
        description: `Pemakaian Pajak Dimuka PPh 25 - ${yearLabel}`,
      });
    }
    if (preview.kurangBayar > 0.01) {
      lines.push({
        debitCode: '22080000',
        creditCode: '22050000',
        amount: preview.kurangBayar,
        description: `PPh 29 kurang bayar - ${yearLabel}`,
      });
    }

    return this.createJournal({
      date: new Date(year, 11, 31),
      description: `Settlement PPh Badan Tahunan - ${yearLabel}${note ? ` — ${note}` : ''}`,
      refType: 'MANUAL',
      lines,
      createdById,
    });
  }

  async getAnnualTaxSettlementHistory() {
    return this.prisma.journalEntry.findMany({
      where: { description: { startsWith: 'Settlement PPh Badan Tahunan' } },
      orderBy: { date: 'desc' },
      include: {
        lines: {
          include: {
            debitAccount: { select: { code: true, name: true } },
            creditAccount: { select: { code: true, name: true } },
          },
        },
        createdBy: { select: { id: true, name: true } },
      },
    });
  }

  /** Gaji dibayar → Beban Gaji Umum (D) vs Bank spesifik (K, fallback Bank BNI) */
  async journalPayrollPaid(
    payrollId: string,
    amount: number,
    employee: string,
    createdById?: string,
    cashBankAccountCode?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const bankCode = cashBankAccountCode || ACC.BANK_BNI;

    return this.createJournal({
      date: new Date(),
      description: `Pembayaran gaji - ${employee}`,
      refType: 'PAYROLL',
      refId: payrollId,
      // Dr Beban Gaji Umum (62101000) / Cr Bank Spesifik
      lines: [{ debitCode: ACC.BEBAN_GAJI_UMUM, creditCode: bankCode, amount }],
      createdById,
      tx,
    });
  }

  /**
   * Pengeluaran manual — menggunakan accountCode 8-digit langsung
   * Dr {accountCode dari COA} / Cr Bank spesifik (fallback Bank BNI kalau
   * tidak dipilih)
   */
  async journalManualExpense(
    expenseId: string,
    amount: number,
    description: string,
    accountCode: string,
    createdById?: string,
    cashBankAccountCode?: string,
  ) {
    const bankCode = cashBankAccountCode || ACC.BANK_BNI;

    return this.createJournal({
      date: new Date(),
      description,
      refType: 'MANUAL_EXPENSE',
      refId: expenseId,
      lines: [{ debitCode: accountCode, creditCode: bankCode, amount }],
      createdById,
    });
  }

  /**
   * Pemasukan manual — menggunakan accountCode 8-digit langsung
   * Dr Bank spesifik (fallback Bank BNI kalau tidak dipilih) / Cr {accountCode dari COA}
   */
  async journalManualIncome(
    incomeId: string,
    amount: number,
    description: string,
    accountCode: string,
    createdById?: string,
    cashBankAccountCode?: string,
  ) {
    const bankCode = cashBankAccountCode || ACC.BANK_BNI;

    return this.createJournal({
      date: new Date(),
      description,
      refType: 'MANUAL_INCOME',
      refId: incomeId,
      lines: [
        { debitCode: bankCode, creditCode: accountCode, amount },
      ],
      createdById,
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  // getBalance — Fungsi Core Query untuk 4 Laporan Keuangan
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Hitung saldo satu akun (atau akun + seluruh children-nya) dari GL.
   * Mendukung:
   *   - asOfDate: untuk Neraca (akumulasi dari awal s/d cutoff)
   *   - startDate/endDate: untuk Laba Rugi / Arus Kas (periode)
   *   - includeChildren: jika true, rekursif sum seluruh sub-akun
   */
  async getBalance(params: {
    accountCode: string;
    asOfDate?: Date;
    startDate?: Date;
    endDate?: Date;
    includeChildren?: boolean;
  }): Promise<number> {
    const { accountCode, asOfDate, startDate, endDate, includeChildren } = params;

    const account = await this.prisma.chartOfAccount.findUnique({
      where: { code: accountCode },
    });
    if (!account) return 0;

    // Kumpulkan account IDs untuk di-query
    let accountIds: string[] = [];

    if (includeChildren) {
      accountIds = await this.getDescendantIds(account.id);
      accountIds.push(account.id);
    } else {
      accountIds = [account.id];
    }

    // Build date filter
    const dateFilter: any = {};
    if (asOfDate) {
      dateFilter.journalEntry = { date: { lte: asOfDate } };
    } else if (startDate || endDate) {
      dateFilter.journalEntry = {
        date: {
          ...(startDate ? { gte: startDate } : {}),
          ...(endDate ? { lte: endDate } : {}),
        },
      };
    }

    const [debitAgg, creditAgg] = await Promise.all([
      this.prisma.journalEntryLine.aggregate({
        where: { debitAccountId: { in: accountIds }, ...dateFilter },
        _sum: { amount: true },
      }),
      this.prisma.journalEntryLine.aggregate({
        where: { creditAccountId: { in: accountIds }, ...dateFilter },
        _sum: { amount: true },
      }),
    ]);

    const totalDebit = Number(debitAgg._sum.amount ?? 0);
    const totalCredit = Number(creditAgg._sum.amount ?? 0);

    // Saldo normal berdasarkan tipe akun
    return account.type === 'ASSET' || account.type === 'EXPENSE'
      ? totalDebit - totalCredit
      : totalCredit - totalDebit;
  }

  /** Helper: ambil semua descendant IDs secara rekursif */
  private async getDescendantIds(parentId: string): Promise<string[]> {
    const children = await this.prisma.chartOfAccount.findMany({
      where: { parentId },
      select: { id: true },
    });

    const ids: string[] = [];
    for (const child of children) {
      ids.push(child.id);
      const grandChildren = await this.getDescendantIds(child.id);
      ids.push(...grandChildren);
    }
    return ids;
  }

  // ─── Buku Besar / Trial Balance ───────────────────────────────

  /**
   * Kalkulasi saldo setiap akun dari General Ledger (JournalEntryLine).
   * Metode: saldo normal tiap tipe akun:
   *   ASSET    / EXPENSE → saldo = total debit - total kredit
   *   LIABILITY / EQUITY / REVENUE → saldo = total kredit - total debit
   */
  async getTrialBalance(params?: { from?: Date; to?: Date }) {
    const allAccounts = await this.prisma.chartOfAccount.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });

    // 1. Hitung saldo untuk setiap akun leaf/non-header langsung dari Jurnal
    const baseBalances = await Promise.all(
      allAccounts.map(async (account) => {
        if (account.isHeader) {
          return { ...account, totalDebit: 0, totalCredit: 0, balance: 0 };
        }

        const dateFilter =
          params?.from || params?.to
            ? {
                journalEntry: {
                  date: {
                    ...(params.from ? { gte: params.from } : {}),
                    ...(params.to ? { lte: params.to } : {}),
                  },
                },
              }
            : {};

        const [debitAgg, creditAgg] = await Promise.all([
          this.prisma.journalEntryLine.aggregate({
            where: { debitAccountId: account.id, ...dateFilter },
            _sum: { amount: true },
          }),
          this.prisma.journalEntryLine.aggregate({
            where: { creditAccountId: account.id, ...dateFilter },
            _sum: { amount: true },
          }),
        ]);

        const totalDebit = Number(debitAgg._sum.amount ?? 0);
        const totalCredit = Number(creditAgg._sum.amount ?? 0);
        const balance = account.type === 'ASSET' || account.type === 'EXPENSE'
            ? totalDebit - totalCredit
            : totalCredit - totalDebit;

        return { ...account, totalDebit, totalCredit, balance };
      }),
    );

    // 2. Buat map untuk referensi cepat
    const accMap = new Map(baseBalances.map(a => [a.id, { ...a }]));

    // 3. Helper fungsi rekursif untuk me-rollup saldo dari leaf ke root
    const computeRollup = (accId: string) => {
      const acc = accMap.get(accId)!;
      const children = Array.from(accMap.values()).filter(a => a.parentId === accId);
      
      let childDebit = 0;
      let childCredit = 0;
      let childBalance = 0;

      for (const child of children) {
        computeRollup(child.id);
        const updatedChild = accMap.get(child.id)!;
        childDebit += updatedChild.totalDebit;
        childCredit += updatedChild.totalCredit;
        childBalance += updatedChild.balance;
      }

      if (acc.isHeader) {
        acc.totalDebit = childDebit;
        acc.totalCredit = childCredit;
        acc.balance = childBalance;
      } else {
        acc.totalDebit += childDebit;
        acc.totalCredit += childCredit;
        acc.balance += childBalance;
      }
    };

    // Jalankan rollup dari semua root
    const rootAccounts = Array.from(accMap.values()).filter(a => !a.parentId);
    for (const root of rootAccounts) {
      computeRollup(root.id);
    }

    // 4. Return array hasil
    return Array.from(accMap.values()).map(a => ({
      code: a.code,
      name: a.name,
      type: a.type,
      isHeader: a.isHeader,
      isPostable: a.isPostable,
      parentId: a.parentId,
      cashFlowCategory: a.cashFlowCategory,
      totalDebit: a.totalDebit,
      totalCredit: a.totalCredit,
      balance: a.balance,
    })).sort((a, b) => a.code.localeCompare(b.code));
  }

  /**
   * Total delta saldo (akhir - awal) seluruh akun leaf dengan
   * cashFlowCategory tertentu, dalam satu rentang tanggal — dipakai Laporan
   * Arus Kas untuk menangkap akun-akun yang belum di-itemize satu-satu
   * (mis. Piutang Pegawai, Uang Muka, Biaya Dibayar Dimuka, dst.), supaya
   * rekonsiliasi arus kas tidak diam-diam kehilangan mutasi akun tersebut.
   */
  async getCashFlowCategoryDelta(params: {
    category: 'OPERATING' | 'INVESTING' | 'FINANCING';
    fromDate: Date;
    toDate: Date;
    excludeAccountTypes?: AccountType[];
    excludeCodes?: string[];
  }): Promise<number> {
    const excludeAccountTypes = params.excludeAccountTypes ?? ['REVENUE', 'EXPENSE'];
    const excludeCodes = new Set(params.excludeCodes ?? []);

    const [tbBegin, tbEnd] = await Promise.all([
      this.getTrialBalance({ to: params.fromDate }),
      this.getTrialBalance({ to: params.toDate }),
    ]);
    const beginMap = new Map(tbBegin.map((a) => [a.code, a.balance]));

    let delta = 0;
    for (const acc of tbEnd) {
      if (acc.isHeader) continue;
      if (acc.cashFlowCategory !== params.category) continue;
      if (excludeAccountTypes.includes(acc.type)) continue;
      if (excludeCodes.has(acc.code)) continue;

      const balanceBegin = beginMap.get(acc.code) ?? 0;
      const change = acc.balance - balanceBegin;
      delta += acc.type === 'ASSET' ? -change : change;
    }
    return delta;
  }

  // ─── Journal Queries ───────────────────────────────────────────

  async findAllJournals(params?: {
    from?: Date;
    to?: Date;
    refType?: JournalRefType;
    refId?: string;
    search?: string;
  }) {
    const journals = await this.prisma.journalEntry.findMany({
      where: {
        ...(params?.from || params?.to
          ? { date: { gte: params.from, lte: params.to } }
          : {}),
        ...(params?.refType ? { refType: params.refType } : {}),
        ...(params?.refId ? { refId: params.refId } : {}),
      },
      orderBy: { date: 'desc' },
      include: {
        lines: {
          include: { debitAccount: true, creditAccount: true },
        },
        createdBy: { select: { id: true, name: true } },
      },
    });

    const refMap = await this.buildRefInfoMap(journals);
    const enriched = journals.map((j) => ({
      ...j,
      ref: j.refId ? refMap.get(`${j.refType}:${j.refId}`) : undefined,
    }));

    // Pencarian nama vendor/customer/counterparty — dilakukan di sini
    // (bukan di query Prisma) karena namanya baru terbentuk setelah
    // resolusi refId di atas, bukan kolom asli di JournalEntry.
    if (params?.search) {
      const q = params.search.toLowerCase();
      return enriched.filter(
        (j) =>
          j.ref?.counterparty?.toLowerCase().includes(q) ||
          j.ref?.documentNo?.toLowerCase().includes(q),
      );
    }

    return enriched;
  }

  /**
   * Resolusi refId → info manusiawi (nama vendor/customer + nomor dokumen
   * asli) per JournalRefType. refId di JournalEntry cuma UUID internal
   * (Invoice.id, VendorBill.id, dst) — bukan relasi Prisma polimorfik
   * (kolomnya `String?` biasa, tidak ada `@relation`), jadi harus di-resolve
   * manual per refType lewat batch query supaya tidak N+1.
   *
   * refType MANUAL_EXPENSE/MANUAL_INCOME/PAYROLL/OPENING_BALANCE/FIXED_ASSET
   * sengaja tidak di-resolve di sini — description-nya sudah manusiawi sejak
   * dibuat (nama pegawai/aset/akun langsung, bukan UUID), lihat komentar di
   * masing-masing journalXxx().
   */
  private async buildRefInfoMap(
    journals: Array<{ refType: JournalRefType; refId: string | null }>,
  ): Promise<Map<string, { counterparty?: string; documentNo?: string }>> {
    const idsByType = new Map<JournalRefType, Set<string>>();
    for (const j of journals) {
      if (!j.refId) continue;
      if (!idsByType.has(j.refType)) idsByType.set(j.refType, new Set());
      idsByType.get(j.refType)!.add(j.refId);
    }

    const map = new Map<string, { counterparty?: string; documentNo?: string }>();

    // INVOICE + MANUAL (refType MANUAL dipakai ulang untuk jurnal penyesuaian invoice)
    const invoiceIds = [
      ...(idsByType.get('INVOICE') ?? []),
      ...(idsByType.get('MANUAL') ?? []),
    ];
    if (invoiceIds.length > 0) {
      const invoices = await this.prisma.invoice.findMany({
        where: { id: { in: invoiceIds } },
        select: { id: true, invoiceNo: true, customer: { select: { name: true } } },
      });
      for (const inv of invoices) {
        const info = { documentNo: inv.invoiceNo, counterparty: inv.customer?.name };
        map.set(`INVOICE:${inv.id}`, info);
        map.set(`MANUAL:${inv.id}`, info);
      }
    }

    // PAYMENT
    const paymentIds = [...(idsByType.get('PAYMENT') ?? [])];
    if (paymentIds.length > 0) {
      const payments = await this.prisma.payment.findMany({
        where: { id: { in: paymentIds } },
        select: { id: true, paymentNo: true, customer: { select: { name: true } } },
      });
      for (const p of payments) {
        map.set(`PAYMENT:${p.id}`, { documentNo: p.paymentNo, counterparty: p.customer?.name });
      }
    }

    // VENDOR_BILL
    const billIds = [...(idsByType.get('VENDOR_BILL') ?? [])];
    if (billIds.length > 0) {
      const bills = await this.prisma.vendorBill.findMany({
        where: { id: { in: billIds } },
        select: { id: true, vendorBillNo: true, vendor: { select: { name: true } } },
      });
      for (const b of bills) {
        map.set(`VENDOR_BILL:${b.id}`, { documentNo: b.vendorBillNo, counterparty: b.vendor?.name });
      }
    }

    // VENDOR_PAYMENT
    const vpIds = [...(idsByType.get('VENDOR_PAYMENT') ?? [])];
    if (vpIds.length > 0) {
      const vps = await this.prisma.vendorPayment.findMany({
        where: { id: { in: vpIds } },
        select: { id: true, vendorPaymentNo: true, vendor: { select: { name: true } } },
      });
      for (const vp of vps) {
        map.set(`VENDOR_PAYMENT:${vp.id}`, {
          documentNo: vp.vendorPaymentNo,
          counterparty: vp.vendor?.name,
        });
      }
    }

    // MANUAL_EXPENSE / MANUAL_INCOME — deskripsinya bebas diketik user
    // ("pemindahan dana dari bank bni"), jadi tidak ketahuan akun COA
    // tujuannya (mis. Bank Transit, Deviden) tanpa expand. accountName
    // sudah tersimpan langsung di baris ManualExpense/ManualIncome sendiri
    // (tidak perlu join tabel lain) — dipakai di sini sebagai "counterparty"
    // supaya konsisten tampil di judul baris jurnal, sama seperti nama
    // vendor/customer untuk refType lain.
    const expenseIds = [...(idsByType.get('MANUAL_EXPENSE') ?? [])];
    if (expenseIds.length > 0) {
      const expenses = await this.prisma.manualExpense.findMany({
        where: { id: { in: expenseIds } },
        select: { id: true, accountName: true },
      });
      for (const e of expenses) {
        map.set(`MANUAL_EXPENSE:${e.id}`, { counterparty: e.accountName });
      }
    }

    const incomeIds = [...(idsByType.get('MANUAL_INCOME') ?? [])];
    if (incomeIds.length > 0) {
      const incomes = await this.prisma.manualIncome.findMany({
        where: { id: { in: incomeIds } },
        select: { id: true, accountName: true },
      });
      for (const i of incomes) {
        map.set(`MANUAL_INCOME:${i.id}`, { counterparty: i.accountName });
      }
    }

    return map;
  }

  /**
   * Buku Besar per akun — semua mutasi 1 akun COA urut tanggal, dengan
   * saldo berjalan (running balance) dan info vendor/customer per baris
   * kalau ada (lewat buildRefInfoMap, sama seperti findAllJournals).
   */
  async getLedgerByAccount(params: { accountCode: string; from?: Date; to?: Date }) {
    const account = await this.resolveAccount(params.accountCode);
    const isDebitNormal = account.type === 'ASSET' || account.type === 'EXPENSE';

    let openingBalance = 0;
    if (params.from) {
      const [debitAgg, creditAgg] = await Promise.all([
        this.prisma.journalEntryLine.aggregate({
          where: { debitAccountId: account.id, journalEntry: { date: { lt: params.from } } },
          _sum: { amount: true },
        }),
        this.prisma.journalEntryLine.aggregate({
          where: { creditAccountId: account.id, journalEntry: { date: { lt: params.from } } },
          _sum: { amount: true },
        }),
      ]);
      const d = Number(debitAgg._sum.amount ?? 0);
      const c = Number(creditAgg._sum.amount ?? 0);
      openingBalance = isDebitNormal ? d - c : c - d;
    }

    const lines = await this.prisma.journalEntryLine.findMany({
      where: {
        OR: [{ debitAccountId: account.id }, { creditAccountId: account.id }],
        journalEntry: {
          ...(params.from || params.to
            ? { date: { ...(params.from ? { gte: params.from } : {}), ...(params.to ? { lte: params.to } : {}) } }
            : {}),
        },
      },
      include: {
        journalEntry: true,
        debitAccount: { select: { code: true, name: true } },
        creditAccount: { select: { code: true, name: true } },
      },
      orderBy: [{ journalEntry: { date: 'asc' } }],
    });

    const refMap = await this.buildRefInfoMap(lines.map((l) => l.journalEntry));

    let running = openingBalance;
    const rows = lines.map((l) => {
      const isDebitSide = l.debitAccountId === account.id;
      const amount = Number(l.amount);
      const delta = isDebitNormal
        ? isDebitSide
          ? amount
          : -amount
        : isDebitSide
          ? -amount
          : amount;
      running += delta;
      const ref = l.journalEntry.refId
        ? refMap.get(`${l.journalEntry.refType}:${l.journalEntry.refId}`)
        : undefined;

      return {
        journalEntryId: l.journalEntryId,
        date: l.journalEntry.date,
        refType: l.journalEntry.refType,
        description: l.journalEntry.description,
        lineDescription: l.description,
        side: isDebitSide ? ('DEBIT' as const) : ('CREDIT' as const),
        counterpartAccount: isDebitSide ? l.creditAccount : l.debitAccount,
        counterparty: ref?.counterparty,
        documentNo: ref?.documentNo,
        amount,
        runningBalance: running,
      };
    });

    return {
      account: { code: account.code, name: account.name, type: account.type },
      openingBalance,
      rows,
      closingBalance: running,
    };
  }

  async findJournalByRef(refType: JournalRefType, refId: string) {
    return this.prisma.journalEntry.findFirst({
      where: { refType, refId },
      include: {
        lines: { include: { debitAccount: true, creditAccount: true } },
      },
    });
  }

  // ─── Cashflow Data ─────────────────────────────────────────────

  async getCashflowSummary() {
    const [
      payments,
      vendorPayments,
      payrolls,
      manualExpenses,
      manualIncomes,
      openingCashAgg,
      openingReceivableSettlements,
      openingPayableSettlements,
    ] = await Promise.all([
      this.prisma.payment.aggregate({ _sum: { amount: true } }),
      this.prisma.vendorPayment.aggregate({ _sum: { amount: true } }),
      this.prisma.payroll.aggregate({
        where: { status: 'PAID' },
        _sum: { amount: true },
      }),
      this.prisma.manualExpense.aggregate({ _sum: { amount: true } }),
      this.prisma.manualIncome.aggregate({ _sum: { amount: true } }),
      // Saldo awal kas/bank — sekarang jumlah semua jurnal OPENING_BALANCE
      // per akun bank (lihat journalOpeningBalanceCash), bukan lagi angka
      // tempelan OpeningBalance.cashAndBank.
      this.prisma.journalEntryLine.aggregate({
        where: { journalEntry: { refType: 'OPENING_BALANCE' } },
        _sum: { amount: true },
      }),
      this.openingBalanceItems.getSettlementTotals('RECEIVABLE'),
      this.openingBalanceItems.getSettlementTotals('PAYABLE'),
    ]);

    const openingCash = Number(openingCashAgg._sum.amount ?? 0);
    const totalIn =
      Number(payments._sum.amount ?? 0) +
      Number(manualIncomes._sum.amount ?? 0) +
      openingReceivableSettlements;
    const totalOut =
      Number(vendorPayments._sum.amount ?? 0) +
      Number(payrolls._sum.amount ?? 0) +
      Number(manualExpenses._sum.amount ?? 0) +
      openingPayableSettlements;
    const currentBalance = openingCash + totalIn - totalOut;

    return { totalIn, totalOut, currentBalance, openingCash };
  }

  async getCashflowProjection() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { currentBalance } = await this.getCashflowSummary();

    const unpaidInvoices = await this.prisma.invoice.findMany({
      where: {
        status: 'UNPAID',
        dueDate: { not: null },
      },
      select: { dueDate: true, grandTotal: true },
    });

    const unpaidVendorBills = await this.prisma.vendorBill.findMany({
      where: {
        status: 'UNPAID',
        dueDate: { not: null },
      },
      select: { dueDate: true, grandTotal: true },
    });

    const scheduledPayrolls = await this.prisma.payroll.findMany({
      where: {
        status: 'DRAFT',
        payDate: {
          gte: today,
          lte: new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000),
        },
      },
      select: { payDate: true, amount: true },
    });

    const projection: {
      date: string;
      cashIn: number;
      cashOut: number;
      balance: number;
      isNegative: boolean;
    }[] = [];

    let runningBalance = currentBalance;

    for (let d = 0; d < 30; d++) {
      const day = new Date(today.getTime() + d * 24 * 60 * 60 * 1000);
      const dayStr = day.toISOString().split('T')[0];

      const dayIn = unpaidInvoices
        .filter(
          (inv) =>
            inv.dueDate && inv.dueDate.toISOString().split('T')[0] === dayStr,
        )
        .reduce((s, inv) => s + Number(inv.grandTotal), 0);

      const dayOut =
        unpaidVendorBills
          .filter(
            (b) =>
              b.dueDate && b.dueDate.toISOString().split('T')[0] === dayStr,
          )
          .reduce((s, b) => s + Number(b.grandTotal), 0) +
        scheduledPayrolls
          .filter((p) => p.payDate.toISOString().split('T')[0] === dayStr)
          .reduce((s, p) => s + Number(p.amount), 0);

      runningBalance += dayIn - dayOut;

      projection.push({
        date: dayStr,
        cashIn: dayIn,
        cashOut: dayOut,
        balance: runningBalance,
        isNegative: runningBalance < 0,
      });
    }

    const warnings = projection.filter((p) => p.isNegative);

    return { currentBalance, projection, warnings };
  }

  async getMonthlyCashflow(year: number) {
    const months = Array.from({ length: 12 }, (_, i) => i);

    const data = await Promise.all(
      months.map(async (m) => {
        const from = new Date(year, m, 1);
        const to = new Date(year, m + 1, 0, 23, 59, 59);

        const [pIn, vpOut, prOut, meOut, miIn] = await Promise.all([
          this.prisma.payment.aggregate({
            where: { createdAt: { gte: from, lte: to } },
            _sum: { amount: true },
          }),
          this.prisma.vendorPayment.aggregate({
            where: { createdAt: { gte: from, lte: to } },
            _sum: { amount: true },
          }),
          this.prisma.payroll.aggregate({
            where: { status: 'PAID', payDate: { gte: from, lte: to } },
            _sum: { amount: true },
          }),
          this.prisma.manualExpense.aggregate({
            where: { createdAt: { gte: from, lte: to } },
            _sum: { amount: true },
          }),
          this.prisma.manualIncome.aggregate({
            where: { createdAt: { gte: from, lte: to } },
            _sum: { amount: true },
          }),
        ]);

        const cashIn =
          Number(pIn._sum.amount ?? 0) + Number(miIn._sum.amount ?? 0);
        const cashOut =
          Number(vpOut._sum.amount ?? 0) +
          Number(prOut._sum.amount ?? 0) +
          Number(meOut._sum.amount ?? 0);

        return { month: m + 1, cashIn, cashOut, net: cashIn - cashOut };
      }),
    );

    return data;
  }
}
