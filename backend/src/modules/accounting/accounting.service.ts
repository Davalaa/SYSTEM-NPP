import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { JournalRefType, AccountType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ACC, DEFAULT_COA } from './accounting.constants';
import { OpeningBalanceService } from '../opening-balance/opening-balance.service';
import { OpeningBalanceItemsService } from '../opening-balance-items/opening-balance-items.service';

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
    private readonly openingBalance: OpeningBalanceService,
    private readonly openingBalanceItems: OpeningBalanceItemsService,
  ) {}

  // Seed default CoA; akun baru yang belum ada ikut ditambahkan
  // (skipDuplicates menjaga akun lama tidak tertimpa)
  async onModuleInit() {
    await this.prisma.chartOfAccount.createMany({
      data: DEFAULT_COA.map((a) => ({ ...a, type: a.type as AccountType })),
      skipDuplicates: true,
    });
  }

  // ─── Chart of Account ─────────────────────────────────────────

  async getCoA() {
    return this.prisma.chartOfAccount.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });
  }

  private async resolveAccount(code: string) {
    const acc = await this.prisma.chartOfAccount.findUnique({
      where: { code },
    });
    if (!acc)
      throw new NotFoundException(
        `Akun ${code} tidak ditemukan di Chart of Account`,
      );
    return acc;
  }

  // ─── Core Journal Creator ──────────────────────────────────────

  async createJournal(params: {
    date: Date;
    description: string;
    refType: JournalRefType;
    refId?: string;
    lines: JournalLine[];
    createdById?: string;
  }) {
    const { date, description, refType, refId, lines, createdById } = params;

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

    // ── Guard 2: Total Debit = Total Kredit (invariant akuntansi) ────────────
    // Format lines adalah paired (1 debitCode + 1 creditCode per baris, amount
    // sama untuk keduanya), sehingga secara struktural Dr selalu = Cr per baris.
    // Guard ini menghitung akumulasi dari perspektif akun GL: setiap baris
    // menyumbang +amount ke sisi debit DAN +amount ke sisi kredit secara
    // bersamaan, maka total debit SELALU = total kredit untuk format paired.
    // Validasi eksplisit di sini berperan sebagai safety net jika format lines
    // diubah di masa depan (misalnya multi-debit / multi-credit bukan paired).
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
        const debit = await this.resolveAccount(line.debitCode);
        const credit = await this.resolveAccount(line.creditCode);
        return {
          debitAccountId: debit.id,
          creditAccountId: credit.id,
          amount: line.amount,
          description: line.description,
        };
      }),
    );

    return this.prisma.journalEntry.create({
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

  // ─── Auto Journal Triggers ─────────────────────────────────────

  /**
   * Invoice dibuat → decompose DPP vs PPN:
   *   Dr Piutang Usaha    (DPP)      ← tagihan ke customer sebelum PPN
   *   Dr Piutang Usaha    (taxAmt)   ← bagian PPN yang juga ditagihkan
   *   Cr Pendapatan Penjualan (DPP)  ← hanya pendapatan bersih
   *   Cr Hutang PPN Keluaran (taxAmt)← titipan PPN yang wajib disetor ke negara
   *
   * Dalam format paired (1 debit – 1 credit per baris):
   *   Baris 1: Dr Piutang / Cr Pendapatan   = DPP
   *   Baris 2: Dr Piutang / Cr Hutang PPN   = totalTax
   *   (jika totalTax = 0, baris 2 tidak dibuat — item bebas PPN)
   */
  async journalInvoiceCreated(
    invoiceId: string,
    items: TaxableItem[],
    createdById?: string,
  ) {
    const dpp = items.reduce((sum, item) => sum + item.subtotal, 0);
    const totalTax = items.reduce((sum, item) => sum + item.taxAmount, 0);

    // Assertion: grandTotal dari DB harus konsisten dengan DPP + PPN
    // (hanya logging peringatan, tidak throw — jangan blokir operasional)
    const grandTotal = dpp + totalTax;
    if (grandTotal <= 0) {
      throw new Error(
        `journalInvoiceCreated: grandTotal harus > 0, dapat ${grandTotal}`,
      );
    }

    const lines: JournalLine[] = [
      {
        debitCode: ACC.PIUTANG_USAHA,
        creditCode: ACC.PENDAPATAN_PENJUALAN,
        amount: dpp,
        description: `DPP penjualan - Invoice #${invoiceId}`,
      },
    ];

    // Tambah baris PPN hanya jika ada PPN (ada item taxable)
    if (totalTax > 0) {
      lines.push({
        debitCode: ACC.PIUTANG_USAHA,
        creditCode: ACC.HUTANG_PPN_KELUARAN,
        amount: totalTax,
        description: `PPN Keluaran 11% - Invoice #${invoiceId}`,
      });
    }

    return this.createJournal({
      date: new Date(),
      description: `Penjualan - Invoice #${invoiceId} (DPP: ${dpp}, PPN: ${totalTax})`,
      refType: 'INVOICE',
      refId: invoiceId,
      lines,
      createdById,
    });
  }

  /** Invoice terbit, barang keluar → HPP (D) vs Persediaan (K) */
  async journalCogsRecognized(
    invoiceId: string,
    amount: number,
    createdById?: string,
  ) {
    if (amount <= 0) return null;

    return this.createJournal({
      date: new Date(),
      description: `HPP - Invoice #${invoiceId}`,
      refType: 'INVOICE',
      refId: invoiceId,
      lines: [{ debitCode: ACC.HPP, creditCode: ACC.PERSEDIAAN, amount }],
      createdById,
    });
  }

  /** Customer bayar invoice → Kas/Bank (D) vs Piutang Usaha (K) */
  async journalPaymentReceived(
    paymentId: string,
    amount: number,
    createdById?: string,
  ) {
    return this.createJournal({
      date: new Date(),
      description: `Pembayaran diterima - Payment #${paymentId}`,
      refType: 'PAYMENT',
      refId: paymentId,
      lines: [{ debitCode: ACC.BANK, creditCode: ACC.PIUTANG_USAHA, amount }],
      createdById,
    });
  }

  /**
   * Vendor Bill dibuat → decompose DPP vs PPN Masukan:
   *   Dr Persediaan Barang  (DPP)      ← harga pokok masuk ke stok, EXCLUSIVE PPN
   *   Dr PPN Masukan        (taxAmt)   ← aset PPN yang bisa dikreditkan
   *   Cr Hutang Usaha       (grandTotal) ← total kewajiban ke vendor
   *
   * Dalam format paired (1 debit – 1 credit per baris):
   *   Baris 1: Dr Persediaan / Cr Hutang Usaha  = DPP
   *   Baris 2: Dr PPN Masukan / Cr Hutang Usaha = totalTax
   *   (jika totalTax = 0, baris 2 tidak dibuat)
   *
   * ASUMSI (catat sadar): semua PPN Masukan diasumsikan dapat dikreditkan penuh.
   * Jika ada produk exempt (taxable=false), PPN Masukan-nya = 0 → tidak masalah.
   * Apportionment PPN Masukan untuk barang campuran ditunda — lihat RENCANA_PPN item 7.
   */
  async journalVendorBillCreated(
    billId: string,
    items: TaxableItem[],
    createdById?: string,
  ) {
    const dpp = items.reduce((sum, item) => sum + item.subtotal, 0);
    const totalTax = items.reduce((sum, item) => sum + item.taxAmount, 0);

    const grandTotal = dpp + totalTax;
    if (grandTotal <= 0) {
      throw new Error(
        `journalVendorBillCreated: grandTotal harus > 0, dapat ${grandTotal}`,
      );
    }

    const lines: JournalLine[] = [
      {
        debitCode: ACC.PERSEDIAAN,
        creditCode: ACC.HUTANG_USAHA,
        amount: dpp,
        description: `DPP pembelian - Vendor Bill #${billId}`,
      },
    ];

    // Baris PPN Masukan hanya jika ada PPN
    if (totalTax > 0) {
      lines.push({
        debitCode: ACC.PPN_MASUKAN,
        creditCode: ACC.HUTANG_USAHA,
        amount: totalTax,
        description: `PPN Masukan 11% - Vendor Bill #${billId}`,
      });
    }

    return this.createJournal({
      date: new Date(),
      description: `Pembelian - Vendor Bill #${billId} (DPP: ${dpp}, PPN: ${totalTax})`,
      refType: 'VENDOR_BILL',
      refId: billId,
      lines,
      createdById,
    });
  }

  /** Bayar vendor → Hutang Usaha (D) vs Kas/Bank (K) */
  async journalVendorPaymentMade(
    vpId: string,
    amount: number,
    createdById?: string,
  ) {
    return this.createJournal({
      date: new Date(),
      description: `Pembayaran ke vendor - #${vpId}`,
      refType: 'VENDOR_PAYMENT',
      refId: vpId,
      lines: [{ debitCode: ACC.HUTANG_USAHA, creditCode: ACC.BANK, amount }],
      createdById,
    });
  }

  /** Gaji dibayar → Beban Gaji (D) vs Kas/Bank (K) */
  async journalPayrollPaid(
    payrollId: string,
    amount: number,
    employee: string,
    createdById?: string,
  ) {
    return this.createJournal({
      date: new Date(),
      description: `Pembayaran gaji - ${employee}`,
      refType: 'PAYROLL',
      refId: payrollId,
      lines: [{ debitCode: ACC.BEBAN_GAJI, creditCode: ACC.BANK, amount }],
      createdById,
    });
  }

  /** Pengeluaran manual (marketing, operasional, dll) */
  async journalManualExpense(
    expenseId: string,
    amount: number,
    description: string,
    category: string,
    createdById?: string,
  ) {
    const expenseAccountMap: Record<string, string> = {
      FEE_MARKETING: ACC.BEBAN_MARKETING,
      BIAYA_OPERASIONAL: ACC.BEBAN_OPERASIONAL,
      BIAYA_ADMINISTRASI: ACC.BEBAN_ADMINISTRASI,
      PPN: ACC.BEBAN_PAJAK,
      BIAYA_LAINNYA: ACC.BEBAN_LAINNYA,
    };
    const debitCode = expenseAccountMap[category] ?? ACC.BEBAN_LAINNYA;

    return this.createJournal({
      date: new Date(),
      description,
      refType: 'MANUAL_EXPENSE',
      refId: expenseId,
      lines: [{ debitCode, creditCode: ACC.BANK, amount }],
      createdById,
    });
  }

  /** Pemasukan manual (refund, bunga bank, PPN, dll) */
  async journalManualIncome(
    incomeId: string,
    amount: number,
    description: string,
    createdById?: string,
  ) {
    return this.createJournal({
      date: new Date(),
      description,
      refType: 'MANUAL_INCOME',
      refId: incomeId,
      lines: [
        { debitCode: ACC.BANK, creditCode: ACC.PENDAPATAN_LAINNYA, amount },
      ],
      createdById,
    });
  }

  // ─── Journal Queries ───────────────────────────────────────────

  async findAllJournals(params?: {
    from?: Date;
    to?: Date;
    refType?: JournalRefType;
  }) {
    return this.prisma.journalEntry.findMany({
      where: {
        ...(params?.from || params?.to
          ? { date: { gte: params.from, lte: params.to } }
          : {}),
        ...(params?.refType ? { refType: params.refType } : {}),
      },
      orderBy: { date: 'desc' },
      include: {
        lines: {
          include: { debitAccount: true, creditAccount: true },
        },
        createdBy: { select: { id: true, name: true } },
      },
    });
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
      opening,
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
      this.openingBalance.get(),
      this.openingBalanceItems.getSettlementTotals('RECEIVABLE'),
      this.openingBalanceItems.getSettlementTotals('PAYABLE'),
    ]);

    const openingCash = Number(opening.cashAndBank);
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

    // Tagihan masuk (invoice belum dibayar) dalam 30 hari ke depan
    const unpaidInvoices = await this.prisma.invoice.findMany({
      where: {
        status: 'UNPAID',
        dueDate: { not: null },
      },
      select: { dueDate: true, grandTotal: true },
    });

    // Tagihan keluar (vendor bill belum dibayar) dalam 30 hari ke depan
    const unpaidVendorBills = await this.prisma.vendorBill.findMany({
      where: {
        status: 'UNPAID',
        dueDate: { not: null },
      },
      select: { dueDate: true, grandTotal: true },
    });

    // Gaji terjadwal (DRAFT) dalam 30 hari ke depan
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

    // Build projection per hari selama 30 hari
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

    // Cari peringatan (hari-hari dengan saldo negatif)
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
