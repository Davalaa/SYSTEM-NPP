import { Injectable } from '@nestjs/common';
import { InvoiceStatus, VendorBillStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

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

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getArAging() {
    const invoices = await this.prisma.invoice.findMany({
      where: { status: InvoiceStatus.UNPAID },
      include: {
        customer: { select: { id: true, name: true, code: true } },
      },
      orderBy: { dueDate: 'asc' },
    });

    const rows = invoices.map((inv) => {
      const amount = Number(inv.grandTotal);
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
      { current: 0, days1to30: 0, days31to60: 0, days61to90: 0, daysOver90: 0, total: 0 },
    );

    // Kelompokkan per customer untuk ringkasan
    const byCustomer = rows.reduce((acc, row) => {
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
    }, {} as Record<string, any>);

    return {
      summary,
      byCustomer: Object.values(byCustomer),
      details: rows,
    };
  }

  async getApAging() {
    const bills = await this.prisma.vendorBill.findMany({
      where: { status: VendorBillStatus.UNPAID },
      include: {
        vendor: { select: { id: true, name: true, code: true } },
      },
      orderBy: { dueDate: 'asc' },
    });

    const rows = bills.map((bill) => {
      const amount = Number(bill.grandTotal);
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
      { current: 0, days1to30: 0, days31to60: 0, days61to90: 0, daysOver90: 0, total: 0 },
    );

    const byVendor = rows.reduce((acc, row) => {
      if (!acc[row.vendorId]) {
        acc[row.vendorId] = {
          vendorId: row.vendorId,
          vendorName: row.vendorName,
          current: 0,
          days1to30: 0,
          days31to60: 0,
          days61to90: 0,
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
    }, {} as Record<string, any>);

    return {
      summary,
      byVendor: Object.values(byVendor),
      details: rows,
    };
  }
}