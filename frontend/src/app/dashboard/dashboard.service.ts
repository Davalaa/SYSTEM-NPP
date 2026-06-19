import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      invoicesToday,
      invoicesMonth,
      unpaidInvoices,
      overdueCount,
      pendingApproval,
      approvedQuotations,
      draftSO,
      confirmedSO,
      totalProducts,
      totalCustomers,
      totalVendors,
    ] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { createdAt: { gte: startOfDay, lte: endOfDay }, status: { not: 'CANCELLED' } },
        select: { grandTotal: true },
      }),

      this.prisma.invoice.findMany({
        where: { createdAt: { gte: startOfMonth }, status: { not: 'CANCELLED' } },
        select: { grandTotal: true },
      }),

      this.prisma.invoice.findMany({
        where: { status: 'UNPAID' },
        select: {
          id: true,
          invoiceNo: true,
          grandTotal: true,
          dueDate: true,
          customer: { select: { name: true } },
        },
        orderBy: { dueDate: 'asc' },
        take: 5,
      }),

      this.prisma.invoice.count({
        where: { status: 'UNPAID', dueDate: { lt: now } },
      }),

      this.prisma.quotation.count({ where: { status: 'WAITING_APPROVAL' } }),
      this.prisma.quotation.count({ where: { status: 'APPROVED' } }),
      this.prisma.salesOrder.count({ where: { status: 'DRAFT' } }),
      this.prisma.salesOrder.count({ where: { status: 'CONFIRMED', createdAt: { gte: startOfMonth } } }),
      this.prisma.product.count({ where: { isActive: true } }),
      this.prisma.customer.count({ where: { isActive: true } }),
      this.prisma.vendor.count({ where: { isActive: true } }),
    ]);

    return {
      penjualan: {
        omzetHariIni: invoicesToday.reduce((s, i) => s + Number(i.grandTotal), 0),
        omzetBulanIni: invoicesMonth.reduce((s, i) => s + Number(i.grandTotal), 0),
        totalPiutang: unpaidInvoices.reduce((s, i) => s + Number(i.grandTotal), 0),
        overdueCount,
        unpaidInvoices,
      },
      quotation: {
        pendingApproval,
        approved: approvedQuotations,
      },
      salesOrder: {
        draft: draftSO,
        confirmedBulanIni: confirmedSO,
      },
      masterData: {
        totalProducts,
        totalCustomers,
        totalVendors,
      },
    };
  }

  async getLowStockAlerts() {
    const balances = await this.prisma.stockBalance.findMany({
      include: {
        product: {
          select: {
            id: true,
            name: true,
            code: true,
            unit: true,
            minimumStock: true,
          },
        },
        warehouse: { select: { id: true, name: true } },
      },
    });

    return balances
      .filter((b) => Number(b.quantity) <= Number(b.product.minimumStock))
      .map((b) => ({
        productId: b.productId,
        productName: b.product.name,
        productCode: b.product.code,
        unit: b.product.unit,
        warehouseName: b.warehouse.name,
        currentStock: Number(b.quantity),
        minimumStock: Number(b.product.minimumStock),
      }));
  }
}