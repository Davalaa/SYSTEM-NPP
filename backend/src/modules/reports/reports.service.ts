import { Injectable, Logger } from '@nestjs/common';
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

import { AccountingService } from '../accounting/accounting.service';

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
    private readonly accountingService: AccountingService,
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
          description: `[${m.accountCode} - ${m.accountName}] ${m.description ?? '-'}`,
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
        // inv.tax adalah RATE (%), bukan nominal — nominal PPN diturunkan dari
        // grandTotal (lihat InvoicesService: grandTotal = subtotal - discount
        // + totalTax + shippingCost).
        tax:
          acc.tax +
          (Number(inv.grandTotal) -
            Number(inv.subtotal) +
            Number(inv.discount) -
            Number(inv.shippingCost)),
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

  async getPurchaseDetailReport(range: DateRange) {
    const dateFilter =
      range.from || range.to
        ? {
            billDate: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {};

    const bills = await this.prisma.vendorBill.findMany({
      where: {
        ...dateFilter,
        status: { not: VendorBillStatus.CANCELLED },
      },
      include: {
        vendor: true,
        items: { include: { product: true } },
      },
      orderBy: { billDate: 'asc' },
    });

    const summary = bills.reduce(
      (acc, bill) => ({
        totalItems: acc.totalItems + bill.items.length,
        totalQuantity:
          acc.totalQuantity + bill.items.reduce((s, it) => s + it.quantity, 0),
        subtotal: acc.subtotal + Number(bill.subtotal),
        discount: acc.discount + Number(bill.discount),
        tax: acc.tax + Number(bill.tax),
        grandTotal: acc.grandTotal + Number(bill.grandTotal),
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
      bills,
      totalBills: bills.length,
      summary,
      range: { from: range.from ?? null, to: range.to ?? null },
    };
  }

  // ─── Helper: Saldo Akun dihapus (menggunakan accountingService.getBalance) ───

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
    const trialBalance = await this.accountingService.getTrialBalance(range);
    const getBal = (code: string) => trialBalance.find((a) => a.code === code)?.balance || 0;

    // Rincian saldo per akun leaf di bawah suatu header (by prefix kode 2
    // digit — aman karena digit pertama COA menandai kategori: 10=Aset,
    // 20=Kewajiban, 30=Ekuitas, 40=Pendapatan, 50=HPP, 60=Beban Usaha,
    // 70=Pendapatan Non-Op, 80=Beban Non-Op, tidak ada tabrakan prefix).
    // Dipakai buat breakdown yang sebelumnya cuma stub `{}`/hardcode 0.
    const byPrefix = (prefix: string, excludeCodes: string[] = []): Record<string, number> => {
      const out: Record<string, number> = {};
      for (const acc of trialBalance) {
        if (acc.isHeader || !acc.code.startsWith(prefix) || acc.balance === 0) continue;
        if (excludeCodes.includes(acc.code)) continue;
        out[`${acc.code} - ${acc.name}`] = acc.balance;
      }
      return out;
    };

    const dateFilter =
      range.from || range.to
        ? { date: { ...(range.from ? { gte: range.from } : {}), ...(range.to ? { lte: range.to } : {}) } }
        : {};
    const [manualExpenseGroups, manualIncomeGroups] = await Promise.all([
      this.prisma.manualExpense.groupBy({
        by: ['accountCode', 'accountName'],
        where: dateFilter,
        _sum: { amount: true },
      }),
      this.prisma.manualIncome.groupBy({
        by: ['accountCode', 'accountName'],
        where: dateFilter,
        _sum: { amount: true },
      }),
    ]);
    const manualExpenseByAccount = Object.fromEntries(
      manualExpenseGroups.map((g) => [`${g.accountCode} - ${g.accountName}`, Number(g._sum.amount ?? 0)]),
    );
    const manualIncomeByAccount = Object.fromEntries(
      manualIncomeGroups.map((g) => [`${g.accountCode} - ${g.accountName}`, Number(g._sum.amount ?? 0)]),
    );

    // ── I. PENDAPATAN ───────────────────────────────────────────────────
    const penjualanBersih = getBal('40000000');

    // ── II. HARGA POKOK PENJUALAN ───────────────────────────────────────
    const cogs = getBal('50000000');
    const labaKotor = penjualanBersih - cogs;

    // ── III. BEBAN USAHA ────────────────────────────────────────────────
    const bebanUsaha = getBal('6000000');
    const bebanPenjualan = getBal('6100000');
    const bebanUmumAdmin = getBal('6200000');
    const payrollExpense = getBal('62101000'); // By. Gaji dan Tunjangan — akun yang dipakai journalPayrollPaid

    const labaUsaha = labaKotor - bebanUsaha;

    // ── IV. PENDAPATAN & BEBAN NON-OPERASIONAL ─────────────────────────
    // 80999900 (Pajak Badan Kini) SENGAJA dikeluarkan dari "Beban Lain-lain"
    // di sini — itu bukan beban non-operasional biasa, tapi Pajak Kini yang
    // ditampilkan terpisah di bagian V agar tidak dipotong dua kali dari
    // labaSebelumPajak.
    const pendapatanLain = getBal('70000000');
    const pajakKiniBalance = getBal('80999900');
    const bebanLain = getBal('80000000') - pajakKiniBalance;
    const netPendapatanBebanLain = pendapatanLain - bebanLain;

    const labaSebelumPajak = labaUsaha + netPendapatanBebanLain;

    // ── V. PAJAK PENGHASILAN ─────────────────────────────────────────────
    // Diisi dari Settlement Tahunan PPh Badan (lihat AccountingService.
    // confirmAnnualTaxSettlement) — bukan hardcode 0 lagi.
    const pajakKini = pajakKiniBalance;
    const pajakTangguhan = 0;
    const totalPajakPenghasilan = pajakKini + pajakTangguhan;

    const labaSetelahPajak = labaSebelumPajak - totalPajakPenghasilan;

    return {
      range: { from: range.from ?? null, to: range.to ?? null },

      // Sesuai format Excel
      pendapatan: {
        penjualanBersih,
      },
      hpp: cogs,
      labaKotor,
      marginKotorPercent:
        penjualanBersih > 0 ? (labaKotor / penjualanBersih) * 100 : 0,

      bebanUsaha: {
        bebanPenjualan,
        bebanUmumAdmin: {
          payroll: payrollExpense,
          total: bebanUmumAdmin,
        },
        total: bebanUsaha,
      },
      labaUsaha,

      pendapatanBebanLain: {
        pendapatanLain: {
          byAccount: byPrefix('70'),
          total: pendapatanLain,
        },
        bebanLain: {
          byAccount: byPrefix('80', ['80999900']),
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
        payroll: payrollExpense,
        manualExpenseByAccount,
        total: bebanUsaha,
      },
      otherIncome: {
        manualIncomeByAccount,
        total: pendapatanLain,
      },
      netProfit: labaSetelahPajak,
      marginPercent:
        penjualanBersih > 0 ? (labaKotor / penjualanBersih) * 100 : 0,
      netMarginPercent:
        penjualanBersih > 0 ? (labaSetelahPajak / penjualanBersih) * 100 : 0,
      totalInvoices: 0, // Not needed anymore since we pull from GL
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
    const trialBalance = await this.accountingService.getTrialBalance({ to: asOfDate });
    const getBal = (code: string) => trialBalance.find((a) => a.code === code)?.balance || 0;

    // ── SALDO AWAL (migrasi, di luar GL) ──────────────────────────────────
    // OpeningBalanceItem (piutang/hutang awal sub-ledger) tidak pernah
    // dijurnal ke GL — jadi tidak ikut ke getTrialBalance() di atas.
    // Ditambahkan manual di sini supaya Neraca tetap mencerminkan saldo awal
    // migrasi, dengan entri penyeimbang di ekuitas (lihat
    // openingBalanceEquityContribution di bawah) supaya Neraca tetap balance
    // (Aset = Kewajiban + Ekuitas). Saldo awal Kas & Bank TIDAK di sini lagi
    // — sekarang dijurnal sungguhan per akun bank (lihat
    // AccountingService.journalOpeningBalanceCash), jadi sudah otomatis
    // ikut ke getTrialBalance() / getBal('12000000') di bawah.
    const openingItemTotals = await this.openingBalanceItems.getOutstandingTotals(asOfDate);
    const openingGrossTotals = await this.openingBalanceItems.getGrossTotals(asOfDate);
    const openingReceivableSettlements = await this.openingBalanceItems.getSettlementTotals(
      'RECEIVABLE',
      { to: asOfDate },
    );
    const openingPayableSettlements = await this.openingBalanceItems.getSettlementTotals(
      'PAYABLE',
      { to: asOfDate },
    );

    // ── AKTIVA (ASET) ────────────────────────────────────────────────────
    const kasSetaraKas =
      getBal('12000000') +
      openingReceivableSettlements -
      openingPayableSettlements;
    const investasi = getBal('11000000');
    // Piutang dipecah 3 baris sesuai Neraca Excel (Piutang Usaha/Pegawai/
    // Lain-lain) — openingItemTotals (sub-ledger Saldo Awal per pelanggan)
    // cuma relevan buat Piutang Usaha, bukan Pegawai/Lain-lain.
    const piutangUsaha = getBal('13010000') + openingItemTotals.receivables;
    const piutangPegawai = getBal('13020000');
    const piutangLainLain = getBal('13030000') + getBal('13090000');
    const piutang = piutangUsaha + piutangPegawai + piutangLainLain;
    const pembayaranDimuka = getBal('14000000');
    const persediaan = getBal('15010000'); // Note: ini bukan header di excel tapi leaf dari 10000000
    const pajakDibayarDimuka = getBal('16000000');
    const biayaDibayarDimuka = getBal('17000000');

    const aktivaTetap = getBal('18000000');

    // Untuk Aktiva Tetap Breakdown — per jenis aset sesuai Neraca Excel
    const tanah = getBal('18101000');
    const gedung = getBal('18102000');
    const kendaraan = getBal('18103000');
    const peralatanKantor = getBal('18104000');
    const perabotKantor = getBal('18105000');
    const hargaPerolehan = getBal('18100000');
    const akumulasiPenyusutan = getBal('18200000'); // normalnya contra-asset (kalau expense/asset normal, ini akan negatif)

    // Saldo awal (opening AR/AP) menambah nilai riil di atas, jadi total
    // grup Aset Lancar (dihitung dari sum lokal di bawah) sudah termasuknya —
    // tapi getBal('10000000') murni dari GL, jadi perlu ditambah delta yang
    // sama supaya konsisten dengan komponennya. Kas & Bank tidak perlu lagi
    // di sini karena sudah masuk GL (lihat catatan kasSetaraKas di atas).
    const openingCashContribution =
      openingReceivableSettlements - openingPayableSettlements;
    const totalAktiva =
      getBal('10000000') + openingCashContribution + openingItemTotals.receivables;

    // ── KEWAJIBAN ────────────────────────────────────────────────────────
    const utangSupplier = getBal('21010000') + openingItemTotals.payables;
    const uangMukaPelanggan = getBal('21020000');
    const utangPajak = getBal('22000000');
    const biayaYMHDibayar = getBal('24000000');
    const utangLainLain = getBal('25000000');

    const totalKewajiban = getBal('20000000') + openingItemTotals.payables;

    // ── EKUITAS ──────────────────────────────────────────────────────────
    const modal = getBal('31000000');
    const saldoLaba = getBal('32000000');
    const labaTahunBerjalan = getBal('33000000');

    const totalEkuitas = getBal('30000000');

    // Saldo awal migrasi piutang/hutang awal diakui sekali di ekuitas saat
    // pertama kali dicatat — pakai nilai GROSS (bukan sisa setelah
    // settlement), karena settlement sudah self-balancing di sisi
    // aset/kewajiban saja (kas naik/turun vs AR/AP turun/naik, tidak
    // menyentuh ekuitas lagi). Kas & Bank tidak di sini lagi — jurnal saldo
    // awal per bank sudah punya penyeimbang ekuitasnya sendiri di GL
    // (Cr Laba Belum Dibagi), sudah otomatis masuk getBal('30000000').
    const openingBalanceEquityContribution =
      openingGrossTotals.receivables - openingGrossTotals.payables;

    // Selisih = Aktiva - (Kewajiban + Ekuitas)
    // Di akuntansi murni, pendapatan dan beban masuk ke Laba Tahun Berjalan di ekuitas
    // Karena kita tidak otomatis menjurnal penutupan, kita tambahkan laba/rugi bersih ke laba tahun berjalan secara dinamis di report:
    const profitLoss = await this.getProfitLoss({ to: asOfDate });
    const dinamisLabaBerjalan = labaTahunBerjalan + profitLoss.labaSetelahPajak;
    const dinamisTotalEkuitas =
      totalEkuitas + profitLoss.labaSetelahPajak + openingBalanceEquityContribution;

    return {
      asOfDate,

      // ── Format sesuai Excel ───────────────────────────────────────────
      aktiva: {
        aktivaLancar: {
          kasSetaraKas,
          investasi,
          piutangUsaha,
          piutangPegawai,
          piutangLainLain,
          piutang,
          uangMuka: pembayaranDimuka,
          pembayaranDimuka,
          persediaan,
          biayaDibayarDimuka,
          pajakDibayarDimuka,
          total: kasSetaraKas + investasi + piutang + pembayaranDimuka + persediaan + pajakDibayarDimuka + biayaDibayarDimuka,
        },
        aktivaTetap: {
          tanah,
          gedung,
          kendaraan,
          peralatanKantor,
          perabotKantor,
          akumulasiPenyusutan,
          hargaPerolehan,
          total: aktivaTetap,
        },
        totalAktiva,
      },

      kewajibanDanEkuitas: {
        kewajibanLancar: {
          utangSupplier,
          uangMukaPelanggan,
          utangPajak,
          biayaYMHDibayar,
          utangLainLain,
          total: totalKewajiban,
        },
        ekuitas: {
          modal,
          saldoLaba,
          labaTahunBerjalan: dinamisLabaBerjalan,
          saldoAwalMigrasi: openingBalanceEquityContribution,
          total: dinamisTotalEkuitas,
        },
        totalKewajibanDanEkuitas: totalKewajiban + dinamisTotalEkuitas,
      },

      // Selisih (harus = 0 jika neraca balance)
      selisih: Math.round((totalAktiva - (totalKewajiban + dinamisTotalEkuitas)) * 100) / 100,

      // Field lama — backward compat dengan frontend
      assets: {
        cash: kasSetaraKas,
        accountsReceivable: piutang,
        inventoryValue: persediaan,
        total: totalAktiva,
      },
      liabilities: {
        accountsPayable: utangSupplier,
        total: totalKewajiban,
      },
      equity: {
        capital: modal,
        retainedEarnings: saldoLaba,
        netIncome: dinamisLabaBerjalan,
        total: dinamisTotalEkuitas,
      },
      totalLiabilitiesAndEquity: totalKewajiban + dinamisTotalEkuitas,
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

    // Penyusutan: saldo (net) akun 62206000 "Biaya Penyusutan" selama periode
    // Akun Expense, saldo = debit - credit
    const penyusutan = await this.accountingService.getBalance({
      accountCode: '62206000',
      startDate: fromDate,
      endDate: toDate,
      includeChildren: true,
    });

    // Pinjaman (Utang Lain - Pemegang Saham, 25020000) dihitung di sini juga
    // (bukan cuma di Pendanaan di bawah) karena perlu dikeluarkan dari
    // "Hutang Lain" versi Operasi supaya tidak dobel-hitung — akun ini
    // cashFlowCategory-nya FINANCING, bukan OPERATING.
    const pinjaman = await this.accountingService.getBalance({
      accountCode: '25020000',
      startDate: fromDate,
      endDate: toDate,
    });

    // Perubahan Modal Kerja — 12 baris persis sesuai Laporan Arus Kas Excel:
    // Piutang Usaha/Pegawai/Lain-lain, Uang Muka, Persediaan, Biaya & Pajak
    // Dibayar Dimuka, Hutang Usaha, Hutang Lain, Pajak YMH Dibayar, Beban
    // YMH Dibayar, Beban Pajak. Sebelumnya piutang cuma 1 baris gabungan dan
    // beberapa akun (Uang Muka, Biaya Dibayar Dimuka, Hutang Lain) tidak
    // diitemize sama sekali (kebawa ke "lainnyaOperasi").
    // Aturan: kenaikan ASET = penggunaan kas (-), kenaikan LIABILITAS = sumber kas (+)
    const deltaPiutangUsaha =
      bsEnd.aktiva.aktivaLancar.piutangUsaha -
      bsBegin.aktiva.aktivaLancar.piutangUsaha;
    const deltaPiutangPegawai =
      bsEnd.aktiva.aktivaLancar.piutangPegawai -
      bsBegin.aktiva.aktivaLancar.piutangPegawai;
    const deltaPiutangLainLain =
      bsEnd.aktiva.aktivaLancar.piutangLainLain -
      bsBegin.aktiva.aktivaLancar.piutangLainLain;
    const deltaUangMuka =
      bsEnd.aktiva.aktivaLancar.uangMuka -
      bsBegin.aktiva.aktivaLancar.uangMuka;
    const deltaPersediaan =
      bsEnd.aktiva.aktivaLancar.persediaan -
      bsBegin.aktiva.aktivaLancar.persediaan;
    const deltaBiayaDibayarDimuka =
      bsEnd.aktiva.aktivaLancar.biayaDibayarDimuka -
      bsBegin.aktiva.aktivaLancar.biayaDibayarDimuka;
    const deltaPPNMasukan =
      bsEnd.aktiva.aktivaLancar.pajakDibayarDimuka -
      bsBegin.aktiva.aktivaLancar.pajakDibayarDimuka;
    const deltaHutangUsaha =
      bsEnd.kewajibanDanEkuitas.kewajibanLancar.utangSupplier -
      bsBegin.kewajibanDanEkuitas.kewajibanLancar.utangSupplier;
    // Hutang Lain = seluruh grup 25000000 (Leasing + Pemegang Saham +
    // Lainnya) dikurangi pergerakan Pemegang Saham (sudah dihitung terpisah
    // sebagai `pinjaman` di Pendanaan), ditambah Uang Muka Pelanggan
    // (21020000) — Excel tidak punya baris terpisah untuk Uang Muka
    // Pelanggan, jadi digabung ke sini sebagai "utang lain" operasional.
    const deltaUangMukaPelanggan =
      bsEnd.kewajibanDanEkuitas.kewajibanLancar.uangMukaPelanggan -
      bsBegin.kewajibanDanEkuitas.kewajibanLancar.uangMukaPelanggan;
    const deltaUtangLainLainTotal =
      bsEnd.kewajibanDanEkuitas.kewajibanLancar.utangLainLain -
      bsBegin.kewajibanDanEkuitas.kewajibanLancar.utangLainLain;
    const deltaHutangLain = deltaUtangLainLainTotal - pinjaman + deltaUangMukaPelanggan;
    const deltaHutangPPN =
      bsEnd.kewajibanDanEkuitas.kewajibanLancar.utangPajak -
      bsBegin.kewajibanDanEkuitas.kewajibanLancar.utangPajak;
    const deltaBebanMHD =
      bsEnd.kewajibanDanEkuitas.kewajibanLancar.biayaYMHDibayar -
      bsBegin.kewajibanDanEkuitas.kewajibanLancar.biayaYMHDibayar;
    // Beban Pajak: kas keluar untuk Pajak Penghasilan Badan. Placeholder —
    // sama seperti getProfitLoss().pajakPenghasilan (PPh Badan belum
    // diimplementasi, TODO), jadi selalu 0 hari ini tapi otomatis aktif
    // begitu itu diisi nanti.
    const bebanPajak = -pl.pajakPenghasilan.total;

    // Akun OPERATING lain yang belum diitemize satu-satu di atas — supaya
    // tidak diam-diam hilang dari rekonsiliasi kalau ada akun baru
    // ditambahkan ke kategori OPERATING di kemudian hari.
    const lainnyaOperasi = await this.accountingService.getCashFlowCategoryDelta({
      category: 'OPERATING',
      fromDate,
      toDate,
      excludeCodes: [
        '13010000', '13020000', '13030000', '13090000',
        '14010000', '14010200',
        '15010000',
        '16010000', '16020000', '16030000', '16040000',
        '17010000', '17020000', '17090000',
        '21010000', '21020000',
        '22010000', '22020000', '22030000', '22040000', '22050000',
        '22060000', '22061000', '22062000', '22070000',
        '24010000', '24020000', '24090000',
        '25010000', '25090000',
      ],
    });

    const kasNetOperasi =
      labaSebelumPajak +
      penyusutan -
      deltaPiutangUsaha -
      deltaPiutangPegawai -
      deltaPiutangLainLain -
      deltaUangMuka -
      deltaPersediaan -
      deltaBiayaDibayarDimuka -
      deltaPPNMasukan +
      deltaHutangUsaha +
      deltaHutangLain +
      deltaHutangPPN +
      deltaBebanMHD +
      bebanPajak +
      lainnyaOperasi;

    // ── II. AKTIVITAS INVESTASI ───────────────────────────────────────────
    const deltaAsetTetap = await this.accountingService.getBalance({
      accountCode: '18100000',
      startDate: fromDate,
      endDate: toDate,
      includeChildren: true,
    });

    // Pembelian = kenaikan aset tetap (kas keluar = negatif)
    const pembelianAsetTetap = -deltaAsetTetap;
    const penjualanAsetTetap = 0; // TODO: tambahkan jika ada modul disposal aset

    // Akun INVESTING lain yang belum diitemize satu-satu di atas (mis.
    // Deposito, Saham) — supaya tidak diam-diam hilang dari rekonsiliasi,
    // sama seperti lainnyaOperasi di Aktivitas Operasi.
    const lainnyaInvestasi = await this.accountingService.getCashFlowCategoryDelta({
      category: 'INVESTING',
      fromDate,
      toDate,
      excludeCodes: ['18101000', '18102000', '18103000', '18104000', '18105000'],
    });

    const kasNetInvestasi = pembelianAsetTetap + penjualanAsetTetap + lainnyaInvestasi;

    // ── III. AKTIVITAS PENDANAAN ──────────────────────────────────────────
    // Penambahan Modal (Equity, saldo normal kredit)
    const penambahanModal = await this.accountingService.getBalance({
      accountCode: '31000000',
      startDate: fromDate,
      endDate: toDate,
      includeChildren: true,
    });
    // Pinjaman (Utang Lain - Pemegang Saham) sudah dihitung di atas (dipakai
    // juga untuk mengeluarkan Pemegang Saham dari "Hutang Lain" Operasi).
    // Dividen: EQUITY, dibayar = Dr Deviden/Cr Kas -> getBalance() (kredit -
    // debit) jadi NEGATIF saat dividen dibayar. Dibalik supaya `dividen`
    // merepresentasikan nominal dividen dibayar sebagai angka positif.
    const dividen = -(await this.accountingService.getBalance({
      accountCode: '32020000',
      startDate: fromDate,
      endDate: toDate,
    }));

    // Akun FINANCING lain yang belum diitemize satu-satu di atas — termasuk
    // Laba Belum Dibagi (32010000), tempat jurnal Saldo Awal Kas/Bank per
    // akun bank di-Cr (lihat AccountingService.journalOpeningBalanceCash).
    const lainnyaPendanaan = await this.accountingService.getCashFlowCategoryDelta({
      category: 'FINANCING',
      fromDate,
      toDate,
      excludeCodes: ['31101000', '31102000', '31103000', '25020000', '32020000'],
    });

    const kasNetPendanaan = penambahanModal + pinjaman - dividen + lainnyaPendanaan;

    // ── REKONSILIASI ──────────────────────────────────────────────────────
    const kasAwal = bsBegin.aktiva.aktivaLancar.kasSetaraKas;
    const kasAkhir = bsEnd.aktiva.aktivaLancar.kasSetaraKas;
    const kenaikankasTotal = kasNetOperasi + kasNetInvestasi + kasNetPendanaan;
    // Selisih idealnya = 0; jika tidak = 0 berarti ada transaksi kas
    // yang belum terjurnal (misalnya cash dari payment yang belum melalui GL)
    const selisih =
      Math.round((kasAkhir - kasAwal - kenaikankasTotal) * 100) / 100;

    // ── LIVENESS CHECK & AUDIT GUARD ───────────────────────────────────────
    // Saldo akhir kas hasil rekonsiliasi arus kas WAJIB sama persis dengan
    // saldo GL riil (toleransi pembulatan Rp 0.01). Kalau tidak, ada
    // transaksi kas yang belum terjurnal atau ada akun yang salah/lupa
    // dipetakan cashFlowCategory-nya.
    const livenessValid = Math.abs(selisih) <= 0.01;
    if (!livenessValid) {
      new Logger(ReportsService.name).warn(
        `Liveness check Arus Kas GAGAL untuk periode ${fromDate.toISOString()} - ${toDate.toISOString()}: selisih Rp ${selisih} (kasAkhir GL vs hasil rekonsiliasi tidak sama). Kemungkinan ada transaksi kas yang belum terjurnal atau akun dengan cashFlowCategory yang salah/belum dipetakan.`,
      );
    }
    const livenessCheck = {
      valid: livenessValid,
      selisih,
      message: livenessValid
        ? 'Arus kas terekonsiliasi — saldo akhir kas hasil perhitungan sama dengan saldo GL.'
        : `Selisih Rp ${selisih.toLocaleString('id-ID')} antara hasil rekonsiliasi arus kas dan saldo GL riil. Kemungkinan ada transaksi kas yang belum terjurnal atau akun dengan cashFlowCategory yang belum dipetakan.`,
    };

    return {
      range: { from: fromDate, to: toDate },

      aktivitasOperasi: {
        labaSebelumPajak,
        penyesuaian: {
          penyusutan,
        },
        arusKasSebelumModalKerja: labaSebelumPajak + penyusutan,
        perubahanModalKerja: {
          piutangUsaha: -deltaPiutangUsaha,       // - = kenaikan piutang (kas keluar)
          piutangPegawai: -deltaPiutangPegawai,   // - = kenaikan piutang (kas keluar)
          piutangLainLain: -deltaPiutangLainLain, // - = kenaikan piutang (kas keluar)
          uangMuka: -deltaUangMuka,               // - = kenaikan uang muka (kas keluar)
          persediaan: -deltaPersediaan,           // - = kenaikan stok (kas keluar)
          biayaDibayarDimuka: -deltaBiayaDibayarDimuka, // - = kenaikan biaya dimuka (kas keluar)
          pajakDibayarDimuka: -deltaPPNMasukan,   // - = kenaikan pajak dimuka (kas keluar)
          hutangUsaha: deltaHutangUsaha,          // + = kenaikan hutang (kas masuk)
          hutangLain: deltaHutangLain,            // + = kenaikan hutang lain (kas masuk)
          pajakYMHDibayar: deltaHutangPPN,        // + = kenaikan hutang PPN (kas masuk)
          bebanYMHDibayar: deltaBebanMHD,         // + = kenaikan beban MHD (kas masuk)
          bebanPajak,                             // - = pajak penghasilan badan dibayar (placeholder, PPh Badan belum diimplementasi)
          lainnyaOperasi,                         // akun OPERATING lain yang belum diitemize
        },
        kasNetOperasi,
      },

      aktivitasInvestasi: {
        pembelianAsetTetap, // negatif = kas keluar
        penjualanAsetTetap,
        lainnyaInvestasi, // akun INVESTING lain yang belum diitemize
        kasNetInvestasi,
      },

      aktivitasPendanaan: {
        penambahanModal,
        pinjaman,
        dividen: -dividen,
        lainnyaPendanaan, // akun FINANCING lain yang belum diitemize (termasuk Saldo Awal Kas/Bank)
        kasNetPendanaan,
      },

      kenaikankasTotal,
      kasAwal,
      kasAkhir,
      kasAkhirSeharusnya: kasAwal + kenaikankasTotal,
      selisih, // harus = 0 jika semua kas sudah terjurnal
      livenessCheck,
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
    const labaRetainedAwal = bsBegin.kewajibanDanEkuitas.ekuitas.saldoLaba;
    const totalEkuitasAwal = modalAwal + labaRetainedAwal;

    // Setoran modal per pemegang saham (akun leaf 311010xx-311030xx, sesuai
    // Opsi 1 pada rancangan: sub-akun modal terdaftar per nama pemegang
    // saham). setoranModal (agregat) dihitung dari jumlah ke-3 baris ini,
    // bukan query terpisah ke header 31000000 — supaya konsisten satu sama
    // lain persis (tidak ada celah pembulatan/akun lain di bawah 31000000
    // yang tidak terhitung).
    const shareholderAccounts = [
      { code: '31101000', name: 'Bapak Edy JR' },
      { code: '31102000', name: 'Ibu Zulmi Natria Helfi' },
      { code: '31103000', name: 'Ibu Winarti' },
    ];
    const perShareholder = await Promise.all(
      shareholderAccounts.map(async (s) => {
        const [saldoAwal, setoran, saldoAkhir] = await Promise.all([
          this.accountingService.getBalance({ accountCode: s.code, asOfDate: fromDate }),
          this.accountingService.getBalance({ accountCode: s.code, startDate: fromDate, endDate: toDate }),
          this.accountingService.getBalance({ accountCode: s.code, asOfDate: toDate }),
        ]);
        return { ...s, saldoAwal, setoran, saldoAkhir };
      }),
    );
    const setoranModal = perShareholder.reduce((sum, s) => sum + s.setoran, 0);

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

      // Rincian setoran modal per pemegang saham
      perShareholder,
    };
  }

  // ─── Catatan Laporan Keuangan (Notes to Financial Statements) ─────────

  /**
   * 16 catatan persis sesuai sheet Excel — merinci sub-akun di balik tiap
   * angka besar di Neraca (1-10, per tanggal `asOfDate`) dan Laba Rugi
   * (11-16, per periode `from`-`to`). Sebagian besar angkanya sudah
   * dihitung getBalanceSheet()/getProfitLoss() — di sini tambahannya cuma
   * rincian per-sub-akun yang belum pernah diexpose (per bank, per jenis
   * pajak, per pos "Beban/Hutang Lain", per pemegang saham).
   */
  async getFinancialNotes(params: { asOfDate: Date; from: Date; to: Date }) {
    const { asOfDate, from, to } = params;
    const [trialBalance, bs, pl] = await Promise.all([
      this.accountingService.getTrialBalance({ to: asOfDate }),
      this.getBalanceSheet(asOfDate),
      this.getProfitLoss({ from, to }),
    ]);
    const getBal = (code: string) => trialBalance.find((a) => a.code === code)?.balance || 0;

    // ── 1. Kas & Setara Kas — per akun, bukan cuma total ───────────────
    const kasAccounts = trialBalance
      .filter((a) => !a.isHeader && a.code.startsWith('121'))
      .map((a) => ({ code: a.code, name: a.name, balance: a.balance }));
    const bankAccounts = trialBalance
      .filter((a) => !a.isHeader && a.code.startsWith('122'))
      .map((a) => ({ code: a.code, name: a.name, balance: a.balance }));
    const note1KasSetaraKas = {
      kas: kasAccounts,
      bank: bankAccounts,
      total: bs.aktiva.aktivaLancar.kasSetaraKas,
    };

    // ── 2-3. Piutang Usaha, Persediaan — sudah ada di Neraca ───────────
    const note2PiutangUsaha = bs.aktiva.aktivaLancar.piutangUsaha;
    const note3Persediaan = bs.aktiva.aktivaLancar.persediaan;

    // ── 4. Pajak Dibayar Dimuka — PPN Masukan (sesuai template Excel) ──
    const note4PajakDibayarDimuka = {
      pajakDimukaPPN: getBal('16040000'),
      total: getBal('16040000'),
    };

    // ── 5. Aktiva Tetap (Net) — Kendaraan/Peralatan/Perabot (persis
    // template; Tanah & Gedung tidak ada barisnya di catatan ini walau ada
    // di Neraca utama) ───────────────────────────────────────────────────
    const hpKendaraan = getBal('18103000');
    const hpPeralatanKantor = getBal('18104000');
    const hpPerabotKantor = getBal('18105000');
    const akmKendaraan = getBal('18202000');
    const akmPeralatanKantor = getBal('18203000');
    const akmPerabotKantor = getBal('18204000');
    const note5AktivaTetap = {
      hargaPerolehan: {
        kendaraan: hpKendaraan,
        peralatanKantor: hpPeralatanKantor,
        perabotKantor: hpPerabotKantor,
        total: hpKendaraan + hpPeralatanKantor + hpPerabotKantor,
      },
      akumulasiPenyusutan: {
        kendaraan: akmKendaraan,
        peralatanKantor: akmPeralatanKantor,
        perabotKantor: akmPerabotKantor,
        total: akmKendaraan + akmPeralatanKantor + akmPerabotKantor,
      },
      nilaiBuku:
        hpKendaraan + hpPeralatanKantor + hpPerabotKantor -
        (akmKendaraan + akmPeralatanKantor + akmPerabotKantor),
    };

    // ── 6. Hutang Usaha ─────────────────────────────────────────────────
    const note6HutangUsaha = bs.kewajibanDanEkuitas.kewajibanLancar.utangSupplier;

    // ── 7. Pajak Yang Masih Harus Dibayar — per jenis pajak ────────────
    const ppn = getBal('22060000') + getBal('22061000') + getBal('22062000');
    const pph21 = getBal('22010000');
    const pph23 = getBal('22020000');
    const pph4a2 = getBal('22030000');
    const pph25 = getBal('22040000');
    const pph29 = getBal('22050000');
    const pbb = getBal('22070000');
    const note7PajakYMHDibayar = {
      ppn,
      pph21,
      pph23,
      pph4a2,
      pph25,
      pph29,
      pbb,
      total: ppn + pph21 + pph23 + pph4a2 + pph25 + pph29 + pbb,
    };

    // ── 8. Beban Masih Harus Dibayar — per pos ─────────────────────────
    const biayaKonsultan = getBal('24010000');
    const komisiPenjualan = getBal('24020000');
    const biayaOperasionalLainnya = getBal('24090000');
    const note8BebanYMHDibayar = {
      biayaKonsultan,
      komisiPenjualan,
      biayaOperasionalLainnya,
      total: biayaKonsultan + komisiPenjualan + biayaOperasionalLainnya,
    };

    // ── 9. Hutang Lain — Uang Muka Penjualan (21020000, "Utang Usaha"
    // group di Neraca) digabung dengan grup 25000000, persis pola yang
    // sama seperti "Hutang Lain" di Laporan Arus Kas ──────────────────
    const uangMukaPenjualan = bs.kewajibanDanEkuitas.kewajibanLancar.uangMukaPelanggan;
    const utangLeasing = getBal('25010000');
    const utangPemegangSaham = getBal('25020000');
    const utangLainnya = getBal('25090000');
    const note9HutangLain = {
      uangMukaPenjualan,
      utangLeasing,
      utangPemegangSaham,
      utangLainnya,
      total: uangMukaPenjualan + utangLeasing + utangPemegangSaham + utangLainnya,
    };

    // ── 10. Ekuitas — Modal per pemegang saham ─────────────────────────
    const modalEdyJokoRiyanta = getBal('31101000');
    const modalZulmiNatriaHelfi = getBal('31102000');
    const modalWinarti = getBal('31103000');
    const totalModal = modalEdyJokoRiyanta + modalZulmiNatriaHelfi + modalWinarti;
    const labaDitahanTahunLalu = bs.kewajibanDanEkuitas.ekuitas.saldoLaba;
    const labaTahunBerjalan = bs.kewajibanDanEkuitas.ekuitas.labaTahunBerjalan;
    const note10Ekuitas = {
      modal: {
        edyJokoRiyanta: modalEdyJokoRiyanta,
        zulmiNatriaHelfi: modalZulmiNatriaHelfi,
        winarti: modalWinarti,
        total: totalModal,
      },
      labaDitahanTahunLalu,
      labaTahunBerjalan,
      total: totalModal + labaDitahanTahunLalu + labaTahunBerjalan,
    };

    // ── 11-16. Laba Rugi — sudah dihitung getProfitLoss() ──────────────
    const note11Penjualan = pl.pendapatan.penjualanBersih;
    const note12HargaPokokPenjualan = pl.hpp;
    const note13BebanPenjualan = pl.bebanUsaha.bebanPenjualan;
    const note14BebanAdminUmum = pl.bebanUsaha.bebanUmumAdmin.total;
    const note15PendapatanLain = pl.pendapatanBebanLain.pendapatanLain.total;
    const note16BebanLain = pl.pendapatanBebanLain.bebanLain.total;

    return {
      asOfDate,
      period: { from, to },

      note1KasSetaraKas,
      note2PiutangUsaha,
      note3Persediaan,
      note4PajakDibayarDimuka,
      note5AktivaTetap,
      note6HutangUsaha,
      note7PajakYMHDibayar,
      note8BebanYMHDibayar,
      note9HutangLain,
      note10Ekuitas,
      note11Penjualan,
      note12HargaPokokPenjualan,
      note13BebanPenjualan,
      note14BebanAdminUmum,
      note15PendapatanLain,
      note16BebanLain,
    };
  }
}
