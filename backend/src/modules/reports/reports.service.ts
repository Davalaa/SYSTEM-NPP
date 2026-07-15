import { Injectable } from '@nestjs/common';
import { InvoiceStatus, VendorBillStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OpeningBalanceService } from '../opening-balance/opening-balance.service';
import { OpeningBalanceItemsService } from '../opening-balance-items/opening-balance-items.service';

interface AgingBucket {
  current: number;
  days1to30: number;
  days31to60: number;
  days61to90: number;
  daysOver90: number;
}

function getAgingBucket(dueDate: Date | null, amount: number): AgingBucket {
  const bucket: AgingBucket = {
    current: 0,
    days1to30: 0,
    days31to60: 0,
    days61to90: 0,
    daysOver90: 0,
  };

  if (!dueDate) {
    bucket.current = amount;
    return bucket;
  }

  const now = new Date();
  const diffDays = Math.floor(
    (now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays <= 0) {
    bucket.current = amount;
  } else if (diffDays <= 30) {
    bucket.days1to30 = amount;
  } else if (diffDays <= 60) {
    bucket.days31to60 = amount;
  } else if (diffDays <= 90) {
    bucket.days61to90 = amount;
  } else {
    bucket.daysOver90 = amount;
  }

  return bucket;
}

interface DateRange {
  from?: Date;
  to?: Date;
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly openingBalance: OpeningBalanceService,
    private readonly openingBalanceItems: OpeningBalanceItemsService,
  ) {}

  // ─── AR Aging ─────────────────────────────────────────────────────

  async getArAging() {
    const invoices = await this.prisma.invoice.findMany({
      where: {
        status: { in: [InvoiceStatus.UNPAID, InvoiceStatus.PARTIAL] },
      },
      include: {
        customer: { select: { id: true, name: true, code: true } },
        payments: true,
      },
      orderBy: { dueDate: 'asc' },
    });

    const rows = invoices.map((inv) => {
      const paid = inv.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const amount = Number(inv.grandTotal) - paid;
      const bucket = getAgingBucket(inv.dueDate, amount);
      const daysOverdue = inv.dueDate
        ? Math.max(
            0,
            Math.floor(
              (new Date().getTime() - inv.dueDate.getTime()) /
                (1000 * 60 * 60 * 24),
            ),
          )
        : 0;

      return {
        invoiceId: inv.id,
        invoiceNo: inv.invoiceNo,
        customerId: inv.customerId,
        customerName: inv.customer.name,
        dueDate: inv.dueDate,
        daysOverdue,
        amount,
        ...bucket,
      };
    });

    // Piutang awal migrasi (belum lunas) ikut dihitung sebagai baris "invoice"
    // dengan invoiceNo bertanda SALDO AWAL, supaya satu tempat untuk semua
    // piutang outstanding — bukan cuma dari Invoice transaksi baru.
    const openReceivables = await this.openingBalanceItems.getOpenItems('RECEIVABLE');
    for (const item of openReceivables) {
      if (!item.customerId) continue;
      const bucket = getAgingBucket(item.originalDate, item.remaining);
      const daysOverdue = Math.max(
        0,
        Math.floor(
          (new Date().getTime() - item.originalDate.getTime()) /
            (1000 * 60 * 60 * 24),
        ),
      );
      rows.push({
        invoiceId: item.id,
        invoiceNo: `SALDO AWAL — ${item.description}`,
        customerId: item.customerId,
        customerName: item.customer?.name ?? '-',
        dueDate: item.originalDate,
        daysOverdue,
        amount: item.remaining,
        ...bucket,
      });
    }

    const summary = rows.reduce(
      (acc, row) => ({
        current: acc.current + row.current,
        days1to30: acc.days1to30 + row.days1to30,
        days31to60: acc.days31to60 + row.days31to60,
        days61to90: acc.days61to90 + row.days61to90,
        daysOver90: acc.daysOver90 + row.daysOver90,
        total: acc.total + row.amount,
      }),
      {
        current: 0,
        days1to30: 0,
        days31to60: 0,
        days61to90: 0,
        daysOver90: 0,
        total: 0,
      },
    );

    const byCustomer = rows.reduce(
      (acc, row) => {
        if (!acc[row.customerId]) {
          acc[row.customerId] = {
            customerId: row.customerId,
            customerName: row.customerName,
            current: 0,
            days1to30: 0,
            days31to60: 0,
            days61to90: 0,
            daysOver90: 0,
            total: 0,
          };
        }
        acc[row.customerId].current += row.current;
        acc[row.customerId].days1to30 += row.days1to30;
        acc[row.customerId].days31to60 += row.days31to60;
        acc[row.customerId].days61to90 += row.days61to90;
        acc[row.customerId].daysOver90 += row.daysOver90;
        acc[row.customerId].total += row.amount;
        return acc;
      },
      {} as Record<string, any>,
    );

    return {
      summary,
      byCustomer: Object.values(byCustomer),
      details: rows,
    };
  }

  // ─── AP Aging ─────────────────────────────────────────────────────

  async getApAging() {
    const bills = await this.prisma.vendorBill.findMany({
      where: {
        status: { in: [VendorBillStatus.UNPAID, VendorBillStatus.PARTIAL] },
      },
      include: {
        vendor: { select: { id: true, name: true, code: true } },
        vendorPayments: true,
      },
      orderBy: { dueDate: 'asc' },
    });

    const rows = bills.map((bill) => {
      const paid = bill.vendorPayments.reduce(
        (sum, p) => sum + Number(p.amount),
        0,
      );
      const amount = Number(bill.grandTotal) - paid;
      const bucket = getAgingBucket(bill.dueDate, amount);
      const daysOverdue = bill.dueDate
        ? Math.max(
            0,
            Math.floor(
              (new Date().getTime() - bill.dueDate.getTime()) /
                (1000 * 60 * 60 * 24),
            ),
          )
        : 0;

      return {
        vendorBillId: bill.id,
        vendorBillNo: bill.vendorBillNo,
        vendorId: bill.vendorId,
        vendorName: bill.vendor.name,
        dueDate: bill.dueDate,
        daysOverdue,
        amount,
        ...bucket,
      };
    });

    // Hutang awal migrasi (belum lunas) ikut dihitung sebagai baris
    // "vendor bill" dengan nomor bertanda SALDO AWAL.
    const openPayables = await this.openingBalanceItems.getOpenItems('PAYABLE');
    for (const item of openPayables) {
      if (!item.vendorId) continue;
      const bucket = getAgingBucket(item.originalDate, item.remaining);
      const daysOverdue = Math.max(
        0,
        Math.floor(
          (new Date().getTime() - item.originalDate.getTime()) /
            (1000 * 60 * 60 * 24),
        ),
      );
      rows.push({
        vendorBillId: item.id,
        vendorBillNo: `SALDO AWAL — ${item.description}`,
        vendorId: item.vendorId,
        vendorName: item.vendor?.name ?? '-',
        dueDate: item.originalDate,
        daysOverdue,
        amount: item.remaining,
        ...bucket,
      });
    }

    const summary = rows.reduce(
      (acc, row) => ({
        current: acc.current + row.current,
        days1to30: acc.days1to30 + row.days1to30,
        days31to60: acc.days31to60 + row.days31to60,
        days61to90: acc.days61to90 + row.days61to90,
        daysOver90: acc.daysOver90 + row.daysOver90,
        total: acc.total + row.amount,
      }),
      {
        current: 0,
        days1to30: 0,
        days31to60: 0,
        days61to90: 0,
        daysOver90: 0,
        total: 0,
      },
    );

    const byVendor = rows.reduce(
      (acc, row) => {
        if (!acc[row.vendorId]) {
          acc[row.vendorId] = {
            vendorId: row.vendorId,
            vendorName: row.vendorName,
            current: 0,
            days1to30: 0,
            days31to60: 0,
            days61to60: 0,
            daysOver90: 0,
            total: 0,
          };
        }
        acc[row.vendorId].current += row.current;
        acc[row.vendorId].days1to30 += row.days1to30;
        acc[row.vendorId].days31to60 += row.days31to60;
        acc[row.vendorId].days61to90 += row.days61to90;
        acc[row.vendorId].daysOver90 += row.daysOver90;
        acc[row.vendorId].total += row.amount;
        return acc;
      },
      {} as Record<string, any>,
    );

    return {
      summary,
      byVendor: Object.values(byVendor),
      details: rows,
    };
  }

  // ─── Laporan Pengeluaran ───────────────────────────────────────────

  async getExpenseReport(range: DateRange) {
    const dateFilter =
      range.from || range.to
        ? {
            createdAt: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {};

    const payDateFilter =
      range.from || range.to
        ? {
            payDate: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
            status: 'PAID' as const,
          }
        : { status: 'PAID' as const };

    const [vendorPayments, payrolls, manualExpenses, openingBalanceSettlements] =
      await Promise.all([
        this.prisma.vendorPayment.findMany({
          where: dateFilter,
          include: {
            vendor: { select: { id: true, name: true } },
            vendorBill: { select: { id: true, vendorBillNo: true } },
            createdBy: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.payroll.findMany({
          where: payDateFilter,
          include: {
            createdBy: { select: { id: true, name: true } },
          },
          orderBy: { payDate: 'desc' },
        }),
        this.prisma.manualExpense.findMany({
          where: dateFilter,
          include: {
            createdBy: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.openingBalanceItems.getSettlementsInRange('PAYABLE', range),
      ]);

    const vendorPayTotal = vendorPayments.reduce(
      (s, v) => s + Number(v.amount),
      0,
    );
    const payrollTotal = payrolls.reduce((s, p) => s + Number(p.amount), 0);
    const manualTotal = manualExpenses.reduce(
      (s, m) => s + Number(m.amount),
      0,
    );
    const openingBalanceTotal = openingBalanceSettlements.reduce(
      (s, x) => s + Number(x.amount),
      0,
    );
    const grandTotal = vendorPayTotal + payrollTotal + manualTotal + openingBalanceTotal;

    const categories = [
      {
        key: 'vendor_payment',
        label: 'Pembayaran Vendor (Vendor Bills)',
        icon: '🏭',
        total: vendorPayTotal,
        count: vendorPayments.length,
        items: vendorPayments.map((v) => ({
          id: v.id,
          refNo: v.vendorPaymentNo,
          description: `${v.vendor?.name ?? '-'} — ${v.vendorBill?.vendorBillNo ?? '-'}`,
          amount: Number(v.amount),
          date: v.createdAt,
          method: v.method,
          createdBy: v.createdBy?.name ?? '-',
        })),
      },
      {
        key: 'payroll',
        label: 'Payroll / Gaji Karyawan',
        icon: '💼',
        total: payrollTotal,
        count: payrolls.length,
        items: payrolls.map((p) => ({
          id: p.id,
          refNo: `PAYROLL-${p.id.slice(0, 8).toUpperCase()}`,
          description: `${p.employeeName}${p.position ? ' — ' + p.position : ''} (${p.period})`,
          amount: Number(p.amount),
          date: p.payDate,
          method: null,
          createdBy: p.createdBy?.name ?? '-',
        })),
      },
      {
        key: 'manual_expense',
        label: 'Pengeluaran Manual',
        icon: '🧾',
        total: manualTotal,
        count: manualExpenses.length,
        items: manualExpenses.map((m) => ({
          id: m.id,
          refNo: `ME-${m.id.slice(0, 8).toUpperCase()}`,
          description: `[${m.category}] ${m.description ?? '-'}`,
          amount: Number(m.amount),
          date: m.createdAt,
          method: null,
          createdBy: m.createdBy?.name ?? '-',
        })),
      },
      {
        key: 'opening_balance_payable',
        label: 'Pembayaran Hutang Awal (Migrasi)',
        icon: '🏁',
        total: openingBalanceTotal,
        count: openingBalanceSettlements.length,
        items: openingBalanceSettlements.map((s) => ({
          id: s.id,
          refNo: `OBS-${s.id.slice(0, 8).toUpperCase()}`,
          description: `${s.item.vendor?.name ?? '-'} — ${s.item.description}`,
          amount: Number(s.amount),
          date: s.settlementDate,
          method: null,
          createdBy: s.createdBy?.name ?? '-',
        })),
      },
    ];

    return {
      grandTotal,
      totalTransactions:
        vendorPayments.length +
        payrolls.length +
        manualExpenses.length +
        openingBalanceSettlements.length,
      categories,
      range: { from: range.from ?? null, to: range.to ?? null },
    };
  }

  // ─── Laporan Pemasukan ─────────────────────────────────────────────

  async getIncomeReport(range: DateRange) {
    const dateFilter =
      range.from || range.to
        ? {
            createdAt: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {};

    const payments = await this.prisma.payment.findMany({
      where: dateFilter,
      include: {
        customer: { select: { id: true, name: true } },
        invoice: {
          select: {
            id: true,
            invoiceNo: true,
            salesOrder: { select: { salesOrderNo: true } },
          },
        },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const openingBalanceSettlements = await this.openingBalanceItems.getSettlementsInRange(
      'RECEIVABLE',
      range,
    );

    const grandTotal =
      payments.reduce((s, p) => s + Number(p.amount), 0) +
      openingBalanceSettlements.reduce((s, x) => s + Number(x.amount), 0);

    const byCustomerMap: Record<string, any> = {};
    for (const p of payments) {
      const customerId = p.customerId;
      if (!byCustomerMap[customerId]) {
        byCustomerMap[customerId] = {
          customerId,
          customerName: p.customer?.name ?? '-',
          total: 0,
          count: 0,
          items: [],
        };
      }
      byCustomerMap[customerId].total += Number(p.amount);
      byCustomerMap[customerId].count += 1;
      byCustomerMap[customerId].items.push({
        id: p.id,
        refNo: p.paymentNo,
        invoiceNo: p.invoice?.invoiceNo ?? '-',
        salesOrderNo: p.invoice?.salesOrder?.salesOrderNo ?? '-',
        amount: Number(p.amount),
        date: p.createdAt,
        method: p.method,
        createdBy: p.createdBy?.name ?? '-',
      });
    }

    // Pelunasan piutang awal migrasi ikut masuk ke grup pelanggan yang sama,
    // ditandai invoiceNo "SALDO AWAL" supaya jelas beda dari invoice biasa.
    for (const s of openingBalanceSettlements) {
      const customerId = s.item.customerId;
      if (!customerId) continue;
      if (!byCustomerMap[customerId]) {
        byCustomerMap[customerId] = {
          customerId,
          customerName: s.item.customer?.name ?? '-',
          total: 0,
          count: 0,
          items: [],
        };
      }
      byCustomerMap[customerId].total += Number(s.amount);
      byCustomerMap[customerId].count += 1;
      byCustomerMap[customerId].items.push({
        id: s.id,
        refNo: `OBS-${s.id.slice(0, 8).toUpperCase()}`,
        invoiceNo: `SALDO AWAL — ${s.item.description}`,
        salesOrderNo: '-',
        amount: Number(s.amount),
        date: s.settlementDate,
        method: null,
        createdBy: s.createdBy?.name ?? '-',
      });
    }

    return {
      grandTotal,
      totalTransactions: payments.length + openingBalanceSettlements.length,
      byCustomer: Object.values(byCustomerMap),
      range: { from: range.from ?? null, to: range.to ?? null },
    };
  }

  // ─── Laporan Penjualan Detail ───────────────────────────────────────

  async getSalesDetailReport(range: DateRange) {
    const dateFilter =
      range.from || range.to
        ? {
            invoiceDate: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {};

    const invoices = await this.prisma.invoice.findMany({
      where: {
        ...dateFilter,
        status: { not: 'CANCELLED' },
      },
      include: {
        customer: true,
        items: { include: { product: true } },
      },
      orderBy: { invoiceDate: 'asc' },
    });

    const summary = invoices.reduce(
      (acc, inv) => ({
        totalItems: acc.totalItems + inv.items.length,
        totalQuantity:
          acc.totalQuantity + inv.items.reduce((s, it) => s + it.quantity, 0),
        subtotal: acc.subtotal + Number(inv.subtotal),
        discount: acc.discount + Number(inv.discount),
        tax: acc.tax + Number(inv.tax),
        grandTotal: acc.grandTotal + Number(inv.grandTotal),
      }),
      {
        totalItems: 0,
        totalQuantity: 0,
        subtotal: 0,
        discount: 0,
        tax: 0,
        grandTotal: 0,
      },
    );

    return {
      invoices,
      totalInvoices: invoices.length,
      summary,
      range: { from: range.from ?? null, to: range.to ?? null },
    };
  }

  // ─── Helper: Saldo Akun dari GL (Journal Entry Lines) ───────────────

  /**
   * Hitung saldo bruto debit dan kredit sebuah akun dari journal entry lines.
   * Untuk akun ASET   : saldo normal = debit → net = debit - credit (positif = aset)
   * Untuk akun LIABILITAS: saldo normal = kredit → balance owed = credit - debit
   * Untuk akun EKUITAS   : saldo normal = kredit → balance = credit - debit
   */
  private async getAccountGLBalance(
    accountCode: string,
    asOfDate?: Date,
  ): Promise<{ debit: number; credit: number }> {
    const account = await this.prisma.chartOfAccount.findUnique({
      where: { code: accountCode },
    });
    if (!account) return { debit: 0, credit: 0 };

    const dateFilter = asOfDate
      ? { journalEntry: { date: { lte: asOfDate } } }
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

    return {
      debit: Number(debitAgg._sum.amount ?? 0),
      credit: Number(creditAgg._sum.amount ?? 0),
    };
  }

  // ─── Laporan Laba Rugi & Margin ─────────────────────────────────────

  /**
   * Laporan Laba Rugi sesuai format Excel:
   *   I.   Pendapatan  → Penjualan Bersih (DPP, TIDAK termasuk PPN)
   *   II.  HPP
   *   III. Beban Usaha → Beban Penjualan + Beban Umum & Admin
   *   IV.  Pendapatan (Beban) Lain-lain
   *   V.   Pajak Penghasilan
   */
  async getProfitLoss(range: DateRange) {
    const invoiceDateFilter =
      range.from || range.to
        ? {
            invoiceDate: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {};

    const invoices = await this.prisma.invoice.findMany({
      where: { ...invoiceDateFilter, status: { not: 'CANCELLED' } },
      select: {
        grandTotal: true,
        tax: true,
        subtotal: true,
        discount: true,
        shippingCost: true,
        cogsAmount: true,
      },
    });

    // Penjualan Bersih = DPP (grandTotal dikurangi PPN)
    // PPN bukan pendapatan — masuk ke Hutang PPN Keluaran (liabilitas)
    const penjualanBersih = invoices.reduce(
      (s, i) => s + Number(i.grandTotal) - Number(i.tax),
      0,
    );
    const cogs = invoices.reduce((s, i) => s + Number(i.cogsAmount), 0);
    const labaKotor = penjualanBersih - cogs;

    const payrollDateFilter =
      range.from || range.to
        ? {
            payDate: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
            status: 'PAID' as const,
          }
        : { status: 'PAID' as const };

    const expenseDateFilter =
      range.from || range.to
        ? {
            date: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {};

    const [payrolls, manualExpenses, manualIncomes] = await Promise.all([
      this.prisma.payroll.findMany({
        where: payrollDateFilter,
        select: { amount: true },
      }),
      this.prisma.manualExpense.findMany({
        where: expenseDateFilter,
        select: { amount: true, category: true },
      }),
      this.prisma.manualIncome.findMany({
        where: expenseDateFilter,
        select: { amount: true, category: true },
      }),
    ]);

    const payrollTotal = payrolls.reduce((s, p) => s + Number(p.amount), 0);

    // ── III. BEBAN USAHA (pisah sesuai format Laba Rugi) ────────────────
    // Beban Penjualan: biaya yang terkait langsung dengan kegiatan penjualan
    const bebanPenjualan = manualExpenses
      .filter((e) => e.category === 'FEE_MARKETING')
      .reduce((s, e) => s + Number(e.amount), 0);

    // Beban Umum & Administrasi: gaji + operasional + administrasi
    const bebanUmumAdmin =
      payrollTotal +
      manualExpenses
        .filter((e) =>
          ['BIAYA_OPERASIONAL', 'BIAYA_ADMINISTRASI'].includes(e.category),
        )
        .reduce((s, e) => s + Number(e.amount), 0);

    const totalBebanUsaha = bebanPenjualan + bebanUmumAdmin;
    const labaUsaha = labaKotor - totalBebanUsaha;

    // ── IV. PENDAPATAN (BEBAN) LAIN-LAIN ────────────────────────────────
    const pendapatanLain = manualIncomes.reduce(
      (s, i) => s + Number(i.amount),
      0,
    );
    const bebanLain = manualExpenses
      .filter((e) => ['BIAYA_LAINNYA', 'PPN'].includes(e.category))
      .reduce((s, e) => s + Number(e.amount), 0);
    const netPendapatanBebanLain = pendapatanLain - bebanLain;

    const labaSebelumPajak = labaUsaha + netPendapatanBebanLain;

    // ── V. PAJAK PENGHASILAN ─────────────────────────────────────────────
    // PPh Badan — untuk sekarang belum ada fitur hitung otomatis.
    // Input manual via ManualExpense category PPN atau entry jurnal langsung.
    const pajakKini = 0; // TODO: tambahkan input PPh Badan jika dibutuhkan
    const totalPajakPenghasilan = pajakKini;

    const labaSetelahPajak = labaSebelumPajak - totalPajakPenghasilan;

    // Breakdown per kategori untuk keperluan detail report
    const expenseByCategory: Record<string, number> = {};
    for (const e of manualExpenses) {
      expenseByCategory[e.category] =
        (expenseByCategory[e.category] ?? 0) + Number(e.amount);
    }
    const incomeByCategory: Record<string, number> = {};
    for (const i of manualIncomes) {
      incomeByCategory[i.category] =
        (incomeByCategory[i.category] ?? 0) + Number(i.amount);
    }

    return {
      range: { from: range.from ?? null, to: range.to ?? null },

      // Sesuai format Excel — gunakan field ini untuk rendering laporan
      pendapatan: {
        penjualanBersih, // DPP saja, PPN sudah dikeluarkan
      },
      hpp: cogs,
      labaKotor,
      marginKotorPercent:
        penjualanBersih > 0 ? (labaKotor / penjualanBersih) * 100 : 0,

      bebanUsaha: {
        bebanPenjualan,
        bebanUmumAdmin: {
          payroll: payrollTotal,
          operasional: expenseByCategory['BIAYA_OPERASIONAL'] ?? 0,
          administrasi: expenseByCategory['BIAYA_ADMINISTRASI'] ?? 0,
          total: bebanUmumAdmin,
        },
        total: totalBebanUsaha,
      },
      labaUsaha,

      pendapatanBebanLain: {
        pendapatanLain: {
          byCategory: incomeByCategory,
          total: pendapatanLain,
        },
        bebanLain: {
          byCategory: { BIAYA_LAINNYA: expenseByCategory['BIAYA_LAINNYA'] ?? 0, PPN: expenseByCategory['PPN'] ?? 0 },
          total: bebanLain,
        },
        net: netPendapatanBebanLain,
      },

      labaSebelumPajak,
      pajakPenghasilan: {
        pajakKini,
        total: totalPajakPenghasilan,
      },
      labaSetelahPajak,

      // Field lama — dipertahankan untuk backward compat dengan frontend
      revenue: penjualanBersih,
      cogs,
      grossProfit: labaKotor,
      operatingExpenses: {
        payroll: payrollTotal,
        manualExpenseByCategory: expenseByCategory,
        total: totalBebanUsaha,
      },
      otherIncome: {
        manualIncomeByCategory: incomeByCategory,
        total: pendapatanLain,
      },
      netProfit: labaSetelahPajak,
      marginPercent:
        penjualanBersih > 0 ? (labaKotor / penjualanBersih) * 100 : 0,
      netMarginPercent:
        penjualanBersih > 0 ? (labaSetelahPajak / penjualanBersih) * 100 : 0,
      totalInvoices: invoices.length,
    };
  }

  // ─── Neraca (Balance Sheet) ──────────────────────────────────────────

  /**
   * Neraca sesuai format Excel:
   *
   * AKTIVA
   *   Aktiva Lancar  : Kas, Piutang Usaha, Piutang Pegawai, Piutang Lain,
   *                    Uang Muka, Persediaan, Biaya Dibayar Dimuka,
   *                    Pajak Dibayar Dimuka (PPN Masukan)
   *   Aktiva Tetap   : Kendaraan, Peralatan, Perabot, Akum. Penyusutan
   *
   * KEWAJIBAN & EKUITAS
   *   Kewajiban Lancar: Hutang Usaha, Pajak YMH Dibayar (Hutang PPN),
   *                     Beban YMH Dibayar, Hutang Lain
   *   Ekuitas        : Modal, Laba Ditahan, Laba Tahun Berjalan
   */
  async getBalanceSheet(asOfDate: Date = new Date()) {
    // ── Query data existing (tidak diubah) ──────────────────────────────
    const [
      paymentsIn,
      vendorPaymentsOut,
      payrollsOut,
      manualExpensesOut,
      manualIncomesIn,
      unpaidInvoices,
      unpaidVendorBills,
      stockBatches,
      opening,
      openingItemTotals,
      openingReceivableSettlements,
      openingPayableSettlements,
    ] = await Promise.all([
      this.prisma.payment.aggregate({
        where: { paymentDate: { lte: asOfDate } },
        _sum: { amount: true },
      }),
      this.prisma.vendorPayment.aggregate({
        where: { paymentDate: { lte: asOfDate } },
        _sum: { amount: true },
      }),
      this.prisma.payroll.aggregate({
        where: { status: 'PAID', payDate: { lte: asOfDate } },
        _sum: { amount: true },
      }),
      this.prisma.manualExpense.aggregate({
        where: { date: { lte: asOfDate } },
        _sum: { amount: true },
      }),
      this.prisma.manualIncome.aggregate({
        where: { date: { lte: asOfDate } },
        _sum: { amount: true },
      }),
      this.prisma.invoice.findMany({
        where: {
          status: { in: ['UNPAID', 'PARTIAL'] },
          invoiceDate: { lte: asOfDate },
        },
        include: { payments: { where: { paymentDate: { lte: asOfDate } } } },
      }),
      this.prisma.vendorBill.findMany({
        where: {
          status: { in: ['UNPAID', 'PARTIAL'] },
          billDate: { lte: asOfDate },
        },
        include: {
          vendorPayments: { where: { paymentDate: { lte: asOfDate } } },
        },
      }),
      this.prisma.stockBatch.findMany({
        where: { quantity: { gt: 0 } },
        select: { quantity: true, price: true },
      }),
      this.openingBalance.get(),
      this.openingBalanceItems.getOutstandingTotals(asOfDate),
      this.openingBalanceItems.getSettlementTotals('RECEIVABLE', {
        to: asOfDate,
      }),
      this.openingBalanceItems.getSettlementTotals('PAYABLE', { to: asOfDate }),
    ]);

    // ── Query GL balances untuk akun-akun baru ───────────────────────────
    const [
      glPpnMasukan,
      glHutangPPN,
      glBebanMasihHarusDibayar,
      glHutangLainnya,
      glModal,
      glLabaDitahan,
      glKendaraan,
      glPeralatanKantor,
      glPerabotKantor,
      glAkumulasiPenyusutan,
    ] = await Promise.all([
      this.getAccountGLBalance('1-4000', asOfDate), // PPN Masukan
      this.getAccountGLBalance('2-3000', asOfDate), // Hutang PPN Keluaran
      this.getAccountGLBalance('2-4000', asOfDate), // Beban Masih Harus Dibayar
      this.getAccountGLBalance('2-5000', asOfDate), // Hutang Lain-lain
      this.getAccountGLBalance('3-1000', asOfDate), // Modal
      this.getAccountGLBalance('3-2000', asOfDate), // Laba Ditahan
      this.getAccountGLBalance('1-7000', asOfDate), // Kendaraan
      this.getAccountGLBalance('1-7100', asOfDate), // Peralatan Kantor
      this.getAccountGLBalance('1-7200', asOfDate), // Perabot Kantor
      this.getAccountGLBalance('1-7900', asOfDate), // Akumulasi Penyusutan
    ]);

    const includeOpening = new Date(opening.asOfDate) <= asOfDate;

    // ── AKTIVA LANCAR ────────────────────────────────────────────────────
    const kasSetaraKas =
      Number(paymentsIn._sum.amount ?? 0) +
      Number(manualIncomesIn._sum.amount ?? 0) -
      Number(vendorPaymentsOut._sum.amount ?? 0) -
      Number(payrollsOut._sum.amount ?? 0) -
      Number(manualExpensesOut._sum.amount ?? 0) +
      (includeOpening ? Number(opening.cashAndBank) : 0) +
      openingReceivableSettlements -
      openingPayableSettlements;

    const piutangUsaha =
      unpaidInvoices.reduce((sum, inv) => {
        const paid = inv.payments.reduce((s, p) => s + Number(p.amount), 0);
        return sum + Math.max(0, Number(inv.grandTotal) - paid);
      }, 0) + openingItemTotals.receivables;

    // Piutang Pegawai & Piutang Lain-lain: dari GL — belum ada data awal
    const piutangPegawai = 0; // TODO: tambahkan jika ada modul pinjaman pegawai
    const piutangLainnya = 0; // TODO: dari GL 1-2200 jika ada transaksi
    const uangMuka = 0;       // TODO: dari GL 1-5000 jika ada transaksi

    const persediaan = stockBatches.reduce(
      (sum, b) => sum + b.quantity * Number(b.price),
      0,
    );

    const biayaDibayarDimuka = 0; // TODO: dari GL 1-6000 jika ada transaksi

    // PPN Masukan: saldo debit akun 1-4000
    // (meningkat saat beli dari vendor, berkurang saat offset ke Hutang PPN)
    const pajakDibayarDimuka = glPpnMasukan.debit - glPpnMasukan.credit;

    const totalAktivaLancar =
      kasSetaraKas +
      piutangUsaha +
      piutangPegawai +
      piutangLainnya +
      uangMuka +
      persediaan +
      biayaDibayarDimuka +
      pajakDibayarDimuka;

    // ── AKTIVA TETAP ─────────────────────────────────────────────────────
    // Saldo dari GL — akan terisi setelah ada jurnal pembelian aset tetap
    const kendaraan = glKendaraan.debit - glKendaraan.credit;
    const peralatanKantor = glPeralatanKantor.debit - glPeralatanKantor.credit;
    const perabotKantor = glPerabotKantor.debit - glPerabotKantor.credit;
    // Akumulasi Penyusutan: contra-asset, saldo normal kredit
    const akumulasiPenyusutan =
      glAkumulasiPenyusutan.credit - glAkumulasiPenyusutan.debit;

    const totalAktivaTetapBruto =
      kendaraan + peralatanKantor + perabotKantor;
    const totalAktivaTetapNet = totalAktivaTetapBruto - akumulasiPenyusutan;

    const totalAktiva = totalAktivaLancar + totalAktivaTetapNet;

    // ── KEWAJIBAN LANCAR ─────────────────────────────────────────────────
    const hutangUsaha =
      unpaidVendorBills.reduce((sum, bill) => {
        const paid = bill.vendorPayments.reduce(
          (s, p) => s + Number(p.amount),
          0,
        );
        return sum + Math.max(0, Number(bill.grandTotal) - paid);
      }, 0) + openingItemTotals.payables;

    // Hutang PPN Keluaran: saldo kredit akun 2-3000
    const pajakYMHDibayar = glHutangPPN.credit - glHutangPPN.debit;

    // Beban Yang Masih Harus Dibayar: saldo kredit akun 2-4000
    const bebanYMHDibayar =
      glBebanMasihHarusDibayar.credit - glBebanMasihHarusDibayar.debit;

    // Hutang Lain-lain: saldo kredit akun 2-5000
    const hutangLainnya = glHutangLainnya.credit - glHutangLainnya.debit;

    const totalKewajiban =
      hutangUsaha + pajakYMHDibayar + bebanYMHDibayar + hutangLainnya;

    // ── EKUITAS ──────────────────────────────────────────────────────────
    // Modal: saldo kredit akun 3-1000 (diisi via journal entry atau opening)
    const modal = glModal.credit - glModal.debit;

    // Laba Ditahan: saldo kredit akun 3-2000
    const labaDitahan = glLabaDitahan.credit - glLabaDitahan.debit;

    // Laba (Rugi) Tahun Berjalan = plug untuk menyeimbangkan Neraca
    // Total Ekuitas = Total Aktiva - Total Kewajiban (persamaan dasar akuntansi)
    const totalEkuitas = totalAktiva - totalKewajiban;
    const labaTahunBerjalan = totalEkuitas - modal - labaDitahan;

    return {
      asOfDate,

      // ── Format sesuai Excel ───────────────────────────────────────────
      aktiva: {
        aktivaLancar: {
          kasSetaraKas,
          piutangUsaha,
          piutangPegawai,
          piutangLainnya,
          uangMuka,
          persediaan,
          biayaDibayarDimuka,
          pajakDibayarDimuka, // PPN Masukan
          total: totalAktivaLancar,
        },
        aktivaTetap: {
          kendaraan,
          peralatanKantor,
          perabotKantor,
          akumulasiPenyusutan: -akumulasiPenyusutan, // tampilkan sebagai angka negatif
          total: totalAktivaTetapNet,
        },
        totalAktiva,
      },

      kewajibanDanEkuitas: {
        kewajibanLancar: {
          hutangUsaha,
          pajakYMHDibayar,   // Hutang PPN Keluaran
          bebanYMHDibayar,
          hutangLainnya,
          total: totalKewajiban,
        },
        ekuitas: {
          modal,
          labaDitahan,
          labaTahunBerjalan,
          total: totalEkuitas,
        },
        totalKewajibanDanEkuitas: totalKewajiban + totalEkuitas,
      },

      // Selisih (harus = 0 jika neraca balance)
      selisih:
        Math.round((totalAktiva - (totalKewajiban + totalEkuitas)) * 100) /
        100,

      // Field lama — backward compat dengan frontend
      assets: {
        cash: kasSetaraKas,
        accountsReceivable: piutangUsaha,
        inventoryValue: persediaan,
        total: totalAktiva,
      },
      liabilities: {
        accountsPayable: hutangUsaha,
        total: totalKewajiban,
      },
      equity: {
        retainedEarnings: totalEkuitas,
        total: totalEkuitas,
      },
      totalLiabilitiesAndEquity: totalKewajiban + totalEkuitas,
    };
  }

  // ─── Tracking Barang ────────────────────────────────────────────────

  // Riwayat lengkap pergerakan satu produk (opsional per batch): barang
  // masuk dari faktur vendor & barang keluar dari invoice, urut tanggal.
  async getStockTraceability(productId: string, batchNumber?: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, code: true, name: true, unit: true },
    });

    if (!product) {
      return { product: null, movements: [] };
    }

    const movements = await this.prisma.stockMovement.findMany({
      where: {
        productId,
        ...(batchNumber ? { batchNumber } : {}),
      },
      orderBy: { createdAt: 'asc' },
      include: {
        warehouse: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    return {
      product,
      movements: movements.map((m) => ({
        id: m.id,
        type: m.type,
        quantity: m.quantity,
        unit: m.unit,
        batchNumber: m.batchNumber,
        expiryDate: m.expiryDate,
        warehouseName: m.warehouse.name,
        referenceNo: m.referenceNo,
        note: m.note,
        createdByName: m.createdBy?.name ?? null,
        createdAt: m.createdAt,
      })),
    };
  }

  // Aktivitas penjualan per produk sejak tanggal tertentu: kapan terakhir
  // terjual & berapa qty, supaya kelihatan produk yang belum/lama tidak laku.
  async getProductSalesActivity(fromDate?: Date) {
    const [products, invoiceItems] = await Promise.all([
      this.prisma.product.findMany({
        include: { category: { select: { id: true, name: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.invoiceItem.findMany({
        where: { invoice: { status: { not: 'CANCELLED' } } },
        select: {
          productId: true,
          quantity: true,
          invoice: { select: { invoiceDate: true } },
        },
      }),
    ]);

    const statsByProduct: Record<
      string,
      { lastSaleDate: Date; totalQtyAllTime: number; totalQtySinceFrom: number }
    > = {};

    for (const item of invoiceItems) {
      const date = item.invoice.invoiceDate;
      const stat = statsByProduct[item.productId] ?? {
        lastSaleDate: date,
        totalQtyAllTime: 0,
        totalQtySinceFrom: 0,
      };
      if (date > stat.lastSaleDate) stat.lastSaleDate = date;
      stat.totalQtyAllTime += item.quantity;
      if (fromDate && date >= fromDate) {
        stat.totalQtySinceFrom += item.quantity;
      }
      statsByProduct[item.productId] = stat;
    }

    const rows = products.map((p) => {
      const stat = statsByProduct[p.id];
      const soldSinceFrom = fromDate
        ? !!stat && stat.totalQtySinceFrom > 0
        : !!stat;

      return {
        productId: p.id,
        code: p.code,
        name: p.name,
        category: p.category?.name ?? null,
        lastSaleDate: stat?.lastSaleDate ?? null,
        totalQtyAllTime: stat?.totalQtyAllTime ?? 0,
        totalQtySinceFrom: fromDate
          ? (stat?.totalQtySinceFrom ?? 0)
          : (stat?.totalQtyAllTime ?? 0),
        soldSinceFrom,
      };
    });

    // Belum pernah terjual dulu, lalu yang paling lama tidak terjual.
    rows.sort((a, b) => {
      if (!a.lastSaleDate && !b.lastSaleDate)
        return a.name.localeCompare(b.name);
      if (!a.lastSaleDate) return -1;
      if (!b.lastSaleDate) return 1;
      return a.lastSaleDate.getTime() - b.lastSaleDate.getTime();
    });

    return {
      fromDate: fromDate ?? null,
      totalProducts: rows.length,
      notSoldSinceCount: rows.filter((r) => !r.soldSinceFrom).length,
      rows,
    };
  }

  // ─── Helper: Saldo GL untuk Periode Tertentu ─────────────────────────

  /**
   * Sama dengan getAccountGLBalance, tapi filter berdasarkan RANGE tanggal
   * (bukan kumulatif s/d tanggal). Digunakan untuk Laporan Arus Kas.
   */
  private async getAccountGLBalanceForPeriod(
    accountCode: string,
    from: Date,
    to: Date,
  ): Promise<{ debit: number; credit: number }> {
    const account = await this.prisma.chartOfAccount.findUnique({
      where: { code: accountCode },
    });
    if (!account) return { debit: 0, credit: 0 };

    const dateFilter = {
      journalEntry: { date: { gte: from, lte: to } },
    };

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

    return {
      debit: Number(debitAgg._sum.amount ?? 0),
      credit: Number(creditAgg._sum.amount ?? 0),
    };
  }

  // ─── Laporan Arus Kas (Metode Tidak Langsung) ─────────────────────────

  /**
   * Laporan Arus Kas — Metode Tidak Langsung (Indirect Method), sesuai format Excel:
   *
   * I.   Aktivitas Operasi
   *        Laba Sebelum Pajak
   *        + Penyusutan (non-cash)
   *        ± Perubahan Modal Kerja (Piutang, Persediaan, PPN Masukan,
   *                                  Hutang Usaha, Hutang PPN, Beban MHD)
   *
   * II.  Aktivitas Investasi
   *        - Pembelian Aset Tetap
   *        + Penjualan Aset Tetap
   *
   * III. Aktivitas Pendanaan
   *        + Penambahan Modal
   *        + Pinjaman Bank
   *        - Pembayaran Dividen
   *
   * Rekonsiliasi: Kas Awal + Kenaikan Bersih = Kas Akhir (selisih harus = 0)
   */
  async getCashFlowStatement(range: DateRange) {
    const fromDate = range.from ?? new Date(new Date().getFullYear(), 0, 1);
    const toDate = range.to ?? new Date();

    // ── Ambil neraca awal dan akhir untuk hitung perubahan modal kerja ──
    const [bsBegin, bsEnd, pl] = await Promise.all([
      this.getBalanceSheet(fromDate),
      this.getBalanceSheet(toDate),
      this.getProfitLoss({ from: fromDate, to: toDate }),
    ]);

    // ── I. AKTIVITAS OPERASI ──────────────────────────────────────────────
    const labaSebelumPajak = pl.labaSebelumPajak;

    // Penyusutan: debit bersih ke akun 5-8000 selama periode
    const glPenyusutan = await this.getAccountGLBalanceForPeriod(
      '5-8000',
      fromDate,
      toDate,
    );
    const penyusutan = glPenyusutan.debit - glPenyusutan.credit;

    // Perubahan Modal Kerja
    // Aturan: kenaikan ASET = penggunaan kas (-), kenaikan LIABILITAS = sumber kas (+)
    const deltaAR =
      bsEnd.aktiva.aktivaLancar.piutangUsaha -
      bsBegin.aktiva.aktivaLancar.piutangUsaha;
    const deltaPersediaan =
      bsEnd.aktiva.aktivaLancar.persediaan -
      bsBegin.aktiva.aktivaLancar.persediaan;
    const deltaPPNMasukan =
      bsEnd.aktiva.aktivaLancar.pajakDibayarDimuka -
      bsBegin.aktiva.aktivaLancar.pajakDibayarDimuka;
    const deltaHutangUsaha =
      bsEnd.kewajibanDanEkuitas.kewajibanLancar.hutangUsaha -
      bsBegin.kewajibanDanEkuitas.kewajibanLancar.hutangUsaha;
    const deltaHutangPPN =
      bsEnd.kewajibanDanEkuitas.kewajibanLancar.pajakYMHDibayar -
      bsBegin.kewajibanDanEkuitas.kewajibanLancar.pajakYMHDibayar;
    const deltaBebanMHD =
      bsEnd.kewajibanDanEkuitas.kewajibanLancar.bebanYMHDibayar -
      bsBegin.kewajibanDanEkuitas.kewajibanLancar.bebanYMHDibayar;

    const kasNetOperasi =
      labaSebelumPajak +
      penyusutan -
      deltaAR -
      deltaPersediaan -
      deltaPPNMasukan +
      deltaHutangUsaha +
      deltaHutangPPN +
      deltaBebanMHD;

    // ── II. AKTIVITAS INVESTASI ───────────────────────────────────────────
    const [glKendaraanP, glPeralatanP, glPerabotP] = await Promise.all([
      this.getAccountGLBalanceForPeriod('1-7000', fromDate, toDate),
      this.getAccountGLBalanceForPeriod('1-7100', fromDate, toDate),
      this.getAccountGLBalanceForPeriod('1-7200', fromDate, toDate),
    ]);

    // Pembelian = debit bersih ke akun aset tetap (kas keluar = negatif)
    const pembelianAsetTetap = -(
      glKendaraanP.debit +
      glPeralatanP.debit +
      glPerabotP.debit
    );
    const penjualanAsetTetap = 0; // TODO: tambahkan jika ada modul disposal aset

    const kasNetInvestasi = pembelianAsetTetap + penjualanAsetTetap;

    // ── III. AKTIVITAS PENDANAAN ──────────────────────────────────────────
    const glModalPeriod = await this.getAccountGLBalanceForPeriod(
      '3-1000',
      fromDate,
      toDate,
    );
    // Net credit ke Modal = modal yang disetor dalam periode
    const penambahanModal = glModalPeriod.credit - glModalPeriod.debit;
    const pinjaman = 0; // TODO: tambahkan jika ada modul pinjaman bank
    const dividen = 0; // TODO: tambahkan jika ada modul dividen

    const kasNetPendanaan = penambahanModal + pinjaman - dividen;

    // ── REKONSILIASI ──────────────────────────────────────────────────────
    const kasAwal = bsBegin.aktiva.aktivaLancar.kasSetaraKas;
    const kasAkhir = bsEnd.aktiva.aktivaLancar.kasSetaraKas;
    const kenaikankasTotal = kasNetOperasi + kasNetInvestasi + kasNetPendanaan;
    // Selisih idealnya = 0; jika tidak = 0 berarti ada transaksi kas
    // yang belum terjurnal (misalnya cash dari payment yang belum melalui GL)
    const selisih =
      Math.round((kasAkhir - kasAwal - kenaikankasTotal) * 100) / 100;

    return {
      range: { from: fromDate, to: toDate },

      aktivitasOperasi: {
        labaSebelumPajak,
        penyesuaian: {
          penyusutan,
        },
        perubahanModalKerja: {
          piutangUsaha: -deltaAR,           // - = kenaikan piutang (kas keluar)
          persediaan: -deltaPersediaan,     // - = kenaikan stok (kas keluar)
          pajakDibayarDimuka: -deltaPPNMasukan, // - = kenaikan PPN Masukan (kas keluar)
          hutangUsaha: deltaHutangUsaha,    // + = kenaikan hutang (kas masuk)
          pajakYMHDibayar: deltaHutangPPN, // + = kenaikan hutang PPN (kas masuk)
          bebanYMHDibayar: deltaBebanMHD,  // + = kenaikan beban MHD (kas masuk)
        },
        kasNetOperasi,
      },

      aktivitasInvestasi: {
        pembelianAsetTetap, // negatif = kas keluar
        penjualanAsetTetap,
        kasNetInvestasi,
      },

      aktivitasPendanaan: {
        penambahanModal,
        pinjaman,
        dividen: -dividen,
        kasNetPendanaan,
      },

      kenaikankasTotal,
      kasAwal,
      kasAkhir,
      kasAkhirSeharusnya: kasAwal + kenaikankasTotal,
      selisih, // harus = 0 jika semua kas sudah terjurnal
    };
  }

  // ─── Laporan Perubahan Ekuitas ─────────────────────────────────────────

  /**
   * Laporan Perubahan Ekuitas sesuai format Excel:
   *
   * Kolom  : Modal Saham | Saldo Laba Ditahan | Jumlah Ekuitas
   * Baris  :
   *   - Saldo Per 1 Januari [tahun]   (saldo awal)
   *   - Setoran Modal                 (perubahan modal dalam periode)
   *   - Laba (Rugi) Tahun Berjalan    (dari P&L)
   *   - Saldo Per [tanggal akhir]     (saldo akhir)
   */
  async getEquityStatement(range: DateRange) {
    const fromDate = range.from ?? new Date(new Date().getFullYear(), 0, 1);
    const toDate = range.to ?? new Date();

    // Saldo awal ekuitas (per fromDate)
    const bsBegin = await this.getBalanceSheet(fromDate);
    const modalAwal = bsBegin.kewajibanDanEkuitas.ekuitas.modal;
    const labaRetainedAwal = bsBegin.kewajibanDanEkuitas.ekuitas.labaDitahan;
    const totalEkuitasAwal = modalAwal + labaRetainedAwal;

    // Setoran modal dalam periode = net credit ke akun 3-1000
    const glModalPeriod = await this.getAccountGLBalanceForPeriod(
      '3-1000',
      fromDate,
      toDate,
    );
    const setoranModal = glModalPeriod.credit - glModalPeriod.debit;

    // Laba (Rugi) Tahun Berjalan dalam periode
    const pl = await this.getProfitLoss({ from: fromDate, to: toDate });
    const labaTahunBerjalan = pl.labaSetelahPajak;

    // Saldo akhir
    const modalAkhir = modalAwal + setoranModal;
    const labaRetainedAkhir = labaRetainedAwal + labaTahunBerjalan;
    const totalEkuitasAkhir = modalAkhir + labaRetainedAkhir;

    return {
      range: { from: fromDate, to: toDate },

      // Format sesuai tabel Excel (4 kolom, 4 baris)
      tabel: {
        saldoAwal: {
          label: `Saldo Per ${fromDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}`,
          modal: modalAwal,
          labaDitahan: labaRetainedAwal,
          total: totalEkuitasAwal,
        },
        setoranModal: {
          label: 'Setoran Modal',
          modal: setoranModal,
          labaDitahan: 0,
          total: setoranModal,
        },
        labaTahunBerjalan: {
          label: 'Laba (Rugi) Tahun Berjalan',
          modal: 0,
          labaDitahan: labaTahunBerjalan,
          total: labaTahunBerjalan,
        },
        saldoAkhir: {
          label: `Saldo Per ${toDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}`,
          modal: modalAkhir,
          labaDitahan: labaRetainedAkhir,
          total: totalEkuitasAkhir,
        },
      },

      // Flat fields untuk export
      modalAwal,
      labaRetainedAwal,
      totalEkuitasAwal,
      setoranModal,
      labaTahunBerjalan,
      modalAkhir,
      labaRetainedAkhir,
      totalEkuitasAkhir,
    };
  }
}
