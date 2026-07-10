import { Injectable } from '@nestjs/common';
import { InvoiceStatus, VendorBillStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OpeningBalanceService } from '../opening-balance/opening-balance.service';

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

    const [vendorPayments, payrolls, manualExpenses] = await Promise.all([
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
    const grandTotal = vendorPayTotal + payrollTotal + manualTotal;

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
    ];

    return {
      grandTotal,
      totalTransactions:
        vendorPayments.length + payrolls.length + manualExpenses.length,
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

    const grandTotal = payments.reduce((s, p) => s + Number(p.amount), 0);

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

    return {
      grandTotal,
      totalTransactions: payments.length,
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

  // ─── Laporan Laba Rugi & Margin ─────────────────────────────────────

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
      select: { grandTotal: true, cogsAmount: true, shippingCost: true },
    });

    const revenue = invoices.reduce((s, i) => s + Number(i.grandTotal), 0);
    const cogs = invoices.reduce((s, i) => s + Number(i.cogsAmount), 0);
    const grossProfit = revenue - cogs;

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
    const expenseByCategory: Record<string, number> = {};
    for (const e of manualExpenses) {
      expenseByCategory[e.category] =
        (expenseByCategory[e.category] ?? 0) + Number(e.amount);
    }
    const manualExpenseTotal = Object.values(expenseByCategory).reduce(
      (s, v) => s + v,
      0,
    );

    const incomeByCategory: Record<string, number> = {};
    for (const i of manualIncomes) {
      incomeByCategory[i.category] =
        (incomeByCategory[i.category] ?? 0) + Number(i.amount);
    }
    const otherIncomeTotal = Object.values(incomeByCategory).reduce(
      (s, v) => s + v,
      0,
    );

    const operatingExpenses = payrollTotal + manualExpenseTotal;
    const netProfit = grossProfit - operatingExpenses + otherIncomeTotal;
    const marginPercent = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
    const netMarginPercent = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    return {
      range: { from: range.from ?? null, to: range.to ?? null },
      revenue,
      cogs,
      grossProfit,
      marginPercent,
      operatingExpenses: {
        payroll: payrollTotal,
        manualExpenseByCategory: expenseByCategory,
        total: operatingExpenses,
      },
      otherIncome: {
        manualIncomeByCategory: incomeByCategory,
        total: otherIncomeTotal,
      },
      netProfit,
      netMarginPercent,
      totalInvoices: invoices.length,
    };
  }

  // ─── Laporan Neraca (Sederhana) ──────────────────────────────────────

  // Aset = Kas/Bank + Piutang + Persediaan. Liabilitas = Hutang Usaha.
  // Ekuitas = plug (Aset - Liabilitas). Saldo awal (OpeningBalance) ditambah
  // ke Kas/Piutang/Hutang kalau asOfDate laporan >= tanggal saldo awal itu
  // dicatat — supaya laporan "sebelum" saldo awal berlaku tidak ikut kepakai.
  async getBalanceSheet(asOfDate: Date = new Date()) {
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
    ]);

    const includeOpening = new Date(opening.asOfDate) <= asOfDate;

    const cash =
      Number(paymentsIn._sum.amount ?? 0) +
      Number(manualIncomesIn._sum.amount ?? 0) -
      Number(vendorPaymentsOut._sum.amount ?? 0) -
      Number(payrollsOut._sum.amount ?? 0) -
      Number(manualExpensesOut._sum.amount ?? 0) +
      (includeOpening ? Number(opening.cashAndBank) : 0);

    const accountsReceivable =
      unpaidInvoices.reduce((sum, inv) => {
        const paid = inv.payments.reduce((s, p) => s + Number(p.amount), 0);
        return sum + Math.max(0, Number(inv.grandTotal) - paid);
      }, 0) + (includeOpening ? Number(opening.receivables) : 0);

    const inventoryValue = stockBatches.reduce(
      (sum, b) => sum + b.quantity * Number(b.price),
      0,
    );

    const accountsPayable =
      unpaidVendorBills.reduce((sum, bill) => {
        const paid = bill.vendorPayments.reduce(
          (s, p) => s + Number(p.amount),
          0,
        );
        return sum + Math.max(0, Number(bill.grandTotal) - paid);
      }, 0) + (includeOpening ? Number(opening.payables) : 0);

    const totalAssets = cash + accountsReceivable + inventoryValue;
    const totalLiabilities = accountsPayable;
    const equity = totalAssets - totalLiabilities;

    return {
      asOfDate,
      assets: {
        cash,
        accountsReceivable,
        inventoryValue,
        total: totalAssets,
      },
      liabilities: {
        accountsPayable,
        total: totalLiabilities,
      },
      equity: {
        retainedEarnings: equity,
        total: equity,
      },
      totalLiabilitiesAndEquity: totalLiabilities + equity,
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
}
