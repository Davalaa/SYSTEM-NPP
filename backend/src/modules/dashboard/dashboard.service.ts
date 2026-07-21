import { Injectable } from '@nestjs/common';
import {
  InvoiceStatus,
  PaymentMethod,
  PurchaseOrderStatus,
  QuotationStatus,
  SalesOrderStatus,
  StockMovementType,
  VendorBillStatus,
  VendorPaymentMethod,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const [
      totalCustomers,
      totalProducts,
      totalVendors,
      totalQuotations,
      totalSalesOrders,
      totalPurchaseOrders,
      totalInvoices,
      totalPayments,
      totalVendorPayments,
      totalStockIn,
      totalStockOut,
      confirmedSalesAggregate,
      receivedPurchaseAggregate,
      unpaidInvoiceAggregate,
      partialInvoiceAggregate,
      paidInvoiceAggregate,
      paymentAggregate,
      vendorPaymentAggregate,
      invoiceUnpaid,
      invoicePartial,
      invoicePaid,
      invoiceCancelled,
      stockBalances,
    ] = await Promise.all([
      this.prisma.customer.count(),
      this.prisma.product.count(),
      this.prisma.vendor.count(),
      this.prisma.quotation.count(),
      this.prisma.salesOrder.count(),
      this.prisma.purchaseOrder.count(),
      this.prisma.invoice.count(),
      this.prisma.payment.count(),
      this.prisma.vendorPayment.count(),

      this.prisma.stockMovement.count({
        where: {
          type: StockMovementType.IN,
        },
      }),

      this.prisma.stockMovement.count({
        where: {
          type: StockMovementType.OUT,
        },
      }),

      this.prisma.salesOrder.aggregate({
        where: {
          status: SalesOrderStatus.CONFIRMED,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.vendorBill.aggregate({
        where: {
          status: { not: VendorBillStatus.CANCELLED },
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.invoice.aggregate({
        where: {
          status: InvoiceStatus.UNPAID,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.invoice.aggregate({
        where: {
          status: InvoiceStatus.PARTIAL,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.invoice.aggregate({
        where: {
          status: InvoiceStatus.PAID,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.payment.aggregate({
        _sum: {
          amount: true,
        },
      }),

      this.prisma.vendorPayment.aggregate({
        _sum: {
          amount: true,
        },
      }),

      this.prisma.invoice.count({
        where: {
          status: InvoiceStatus.UNPAID,
        },
      }),

      this.prisma.invoice.count({
        where: {
          status: InvoiceStatus.PARTIAL,
        },
      }),

      this.prisma.invoice.count({
        where: {
          status: InvoiceStatus.PAID,
        },
      }),

      this.prisma.invoice.count({
        where: {
          status: InvoiceStatus.CANCELLED,
        },
      }),

      this.prisma.stockBalance.findMany({
        include: {
          product: true,
          warehouse: true,
        },
      }),
    ]);

    const lowStockProducts = stockBalances
      .filter((stock) => stock.quantity <= stock.product.minimumStock)
      .map((stock) => ({
        productId: stock.productId,
        productCode: stock.product.code,
        productName: stock.product.name,
        warehouseId: stock.warehouseId,
        warehouseName: stock.warehouse.name,
        currentStock: stock.quantity,
        minimumStock: stock.product.minimumStock,
      }));

    const totalCashIn = Number(paymentAggregate._sum.amount ?? 0);
    const totalCashOut = Number(vendorPaymentAggregate._sum.amount ?? 0);
    const netCashflow = totalCashIn - totalCashOut;

    return {
      message: 'Dashboard summary berhasil diambil',
      data: {
        masterData: {
          totalCustomers,
          totalProducts,
          totalVendors,
        },
        sales: {
          totalQuotations,
          totalSalesOrders,
          totalConfirmedSalesValue:
            confirmedSalesAggregate._sum.grandTotal ?? 0,
        },
        purchasing: {
          totalPurchaseOrders,
          totalReceivedPurchaseValue:
            receivedPurchaseAggregate._sum.grandTotal ?? 0,
        },
        invoice: {
          totalInvoices,
          unpaid: invoiceUnpaid,
          partial: invoicePartial,
          paid: invoicePaid,
          cancelled: invoiceCancelled,
          totalUnpaidAmount: unpaidInvoiceAggregate._sum.grandTotal ?? 0,
          totalPartialAmount: partialInvoiceAggregate._sum.grandTotal ?? 0,
          totalPaidAmount: paidInvoiceAggregate._sum.grandTotal ?? 0,
        },
        payment: {
          totalPayments,
          totalPaymentAmount: paymentAggregate._sum.amount ?? 0,
        },
        vendorPayment: {
          totalVendorPayments,
          totalVendorPaymentAmount: vendorPaymentAggregate._sum.amount ?? 0,
        },
        cashflow: {
          totalCashIn,
          totalCashOut,
          netCashflow,
        },
        inventory: {
          totalStockIn,
          totalStockOut,
          totalLowStockProducts: lowStockProducts.length,
          lowStockProducts,
        },
      },
    };
  }

  async getInventorySummary() {
    const [
      totalProducts,
      totalWarehouses,
      totalStockIn,
      totalStockOut,
      stockBalances,
      stockBatches,
      latestStockMovements,
    ] = await Promise.all([
      this.prisma.product.count(),

      this.prisma.warehouse.count(),

      this.prisma.stockMovement.count({
        where: {
          type: StockMovementType.IN,
        },
      }),

      this.prisma.stockMovement.count({
        where: {
          type: StockMovementType.OUT,
        },
      }),

      this.prisma.stockBalance.findMany({
        include: {
          product: true,
          warehouse: true,
        },
        orderBy: {
          updatedAt: 'desc',
        },
      }),

      // Nilai persediaan riil dihitung dari harga per-batch (harga yang
      // sungguhan diinput di Vendor Bill saat barang masuk) — sama seperti
      // cara stockOut() menghitung HPP — supaya konsisten dengan saldo
      // Persediaan di Neraca. Harga master produk cuma fallback untuk stok
      // lama yang tidak punya data batch sama sekali.
      this.prisma.stockBatch.findMany({
        where: { quantity: { gt: 0 } },
        select: { productId: true, warehouseId: true, quantity: true, price: true },
      }),

      this.prisma.stockMovement.findMany({
        take: 10,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          product: true,
          warehouse: true,
        },
      }),
    ]);

    const batchByKey = new Map<string, { quantity: number; value: number }>();
    for (const batch of stockBatches) {
      const key = `${batch.productId}|${batch.warehouseId}`;
      const existing = batchByKey.get(key) ?? { quantity: 0, value: 0 };
      existing.quantity += batch.quantity;
      existing.value += batch.quantity * Number(batch.price);
      batchByKey.set(key, existing);
    }

    const stockValue = (stock: (typeof stockBalances)[number]) => {
      const batchInfo = batchByKey.get(`${stock.productId}|${stock.warehouseId}`);
      const batchQty = batchInfo?.quantity ?? 0;
      const batchValue = batchInfo?.value ?? 0;
      // Sisa kuantitas yang tidak tercakup data batch (stok lama) dinilai
      // pakai harga master produk sebagai estimasi, sama seperti fallback
      // di stockOut().
      const legacyQty = Math.max(0, stock.quantity - batchQty);
      return batchValue + legacyQty * Number(stock.product.purchasePrice);
    };

    const totalStockQuantity = stockBalances.reduce((sum, stock) => {
      return sum + stock.quantity;
    }, 0);

    const totalStockValue = stockBalances.reduce((sum, stock) => {
      return sum + stockValue(stock);
    }, 0);

    const lowStockProducts = stockBalances
      .filter((stock) => stock.quantity <= stock.product.minimumStock)
      .map((stock) => ({
        productId: stock.productId,
        productCode: stock.product.code,
        productName: stock.product.name,
        warehouseId: stock.warehouseId,
        warehouseName: stock.warehouse.name,
        currentStock: stock.quantity,
        minimumStock: stock.product.minimumStock,
      }));

    const stockByWarehouse = stockBalances.reduce(
      (result, stock) => {
        const warehouseId = stock.warehouseId;

        if (!result[warehouseId]) {
          result[warehouseId] = {
            warehouseId: stock.warehouseId,
            warehouseCode: stock.warehouse.code,
            warehouseName: stock.warehouse.name,
            totalQuantity: 0,
            totalValue: 0,
          };
        }

        result[warehouseId].totalQuantity += stock.quantity;
        result[warehouseId].totalValue += stockValue(stock);

        return result;
      },
      {} as Record<
        string,
        {
          warehouseId: string;
          warehouseCode: string;
          warehouseName: string;
          totalQuantity: number;
          totalValue: number;
        }
      >,
    );

    return {
      message: 'Inventory summary berhasil diambil',
      data: {
        overview: {
          totalProducts,
          totalWarehouses,
          totalStockQuantity,
          totalStockValue,
          totalStockIn,
          totalStockOut,
          totalLowStockProducts: lowStockProducts.length,
        },
        stockByWarehouse: Object.values(stockByWarehouse),
        lowStockProducts,
        latestStockMovements: latestStockMovements.map((movement) => ({
          id: movement.id,
          productId: movement.productId,
          productCode: movement.product.code,
          productName: movement.product.name,
          warehouseId: movement.warehouseId,
          warehouseName: movement.warehouse.name,
          type: movement.type,
          quantity: movement.quantity,
          referenceNo: movement.referenceNo,
          note: movement.note,
          createdAt: movement.createdAt,
        })),
      },
    };
  }

  async getSalesSummary() {
    const [
      totalQuotations,
      quotationDraft,
      quotationWaitingApproval,
      quotationApproved,
      quotationRejected,
      quotationConverted,
      quotationCancelled,
      totalSalesOrders,
      salesOrderDraft,
      salesOrderConfirmed,
      salesOrderCancelled,
      confirmedSalesAggregate,
      latestQuotations,
      latestSalesOrders,
    ] = await Promise.all([
      this.prisma.quotation.count(),

      this.prisma.quotation.count({
        where: {
          status: QuotationStatus.DRAFT,
        },
      }),

      this.prisma.quotation.count({
        where: {
          status: QuotationStatus.WAITING_APPROVAL,
        },
      }),

      this.prisma.quotation.count({
        where: {
          status: QuotationStatus.APPROVED,
        },
      }),

      this.prisma.quotation.count({
        where: {
          status: QuotationStatus.REJECTED,
        },
      }),

      this.prisma.quotation.count({
        where: {
          status: QuotationStatus.CONVERTED,
        },
      }),

      this.prisma.quotation.count({
        where: {
          status: QuotationStatus.CANCELLED,
        },
      }),

      this.prisma.salesOrder.count(),

      this.prisma.salesOrder.count({
        where: {
          status: SalesOrderStatus.DRAFT,
        },
      }),

      this.prisma.salesOrder.count({
        where: {
          status: SalesOrderStatus.CONFIRMED,
        },
      }),

      this.prisma.salesOrder.count({
        where: {
          status: SalesOrderStatus.CANCELLED,
        },
      }),

      this.prisma.salesOrder.aggregate({
        where: {
          status: SalesOrderStatus.CONFIRMED,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.quotation.findMany({
        take: 5,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          customer: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      }),

      this.prisma.salesOrder.findMany({
        take: 5,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          customer: true,
          sales: true,
          quotation: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      }),
    ]);

    return {
      message: 'Sales summary berhasil diambil',
      data: {
        overview: {
          totalQuotations,
          totalSalesOrders,
          totalConfirmedSalesValue:
            confirmedSalesAggregate._sum.grandTotal ?? 0,
        },
        quotationStatus: {
          draft: quotationDraft,
          waitingApproval: quotationWaitingApproval,
          approved: quotationApproved,
          rejected: quotationRejected,
          converted: quotationConverted,
          cancelled: quotationCancelled,
        },
        salesOrderStatus: {
          draft: salesOrderDraft,
          confirmed: salesOrderConfirmed,
          cancelled: salesOrderCancelled,
        },
        latestQuotations: latestQuotations.map((quotation) => ({
          id: quotation.id,
          quotationNo: quotation.quotationNo,
          customerId: quotation.customerId,
          customerName: quotation.customer.name,
          status: quotation.status,
          quotationDate: quotation.quotationDate,
          validUntil: quotation.validUntil,
          grandTotal: quotation.grandTotal,
          totalItems: quotation.items.length,
          createdAt: quotation.createdAt,
        })),
        latestSalesOrders: latestSalesOrders.map((salesOrder) => ({
          id: salesOrder.id,
          salesOrderNo: salesOrder.salesOrderNo,
          quotationId: salesOrder.quotationId,
          quotationNo: salesOrder.quotation?.quotationNo ?? null,
          customerId: salesOrder.customerId,
          customerName: salesOrder.customer.name,
          salesId: salesOrder.salesId,
          salesName: salesOrder.sales?.name ?? null,
          status: salesOrder.status,
          orderDate: salesOrder.orderDate,
          grandTotal: salesOrder.grandTotal,
          totalItems: salesOrder.items.length,
          createdAt: salesOrder.createdAt,
        })),
      },
    };
  }

  async getPurchasingSummary() {
    const [
      totalPurchaseOrders,
      purchaseOrderDraft,
      purchaseOrderOrdered,
      purchaseOrderReceived,
      purchaseOrderCancelled,
      receivedPurchaseAggregate,
      latestPurchaseOrders,
    ] = await Promise.all([
      this.prisma.purchaseOrder.count(),

      this.prisma.purchaseOrder.count({
        where: {
          status: PurchaseOrderStatus.DRAFT,
        },
      }),

      this.prisma.purchaseOrder.count({
        where: {
          status: PurchaseOrderStatus.ORDERED,
        },
      }),

      this.prisma.purchaseOrder.count({
        where: {
          status: {
            in: [
              PurchaseOrderStatus.RECEIVED,
              PurchaseOrderStatus.PARTIALLY_RECEIVED,
            ],
          },
        },
      }),

      this.prisma.purchaseOrder.count({
        where: {
          status: PurchaseOrderStatus.CANCELLED,
        },
      }),

      this.prisma.vendorBill.aggregate({
        where: {
          status: { not: VendorBillStatus.CANCELLED },
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.purchaseOrder.findMany({
        take: 5,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          vendor: true,
          buyer: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      }),
    ]);

    return {
      message: 'Purchasing summary berhasil diambil',
      data: {
        overview: {
          totalPurchaseOrders,
          totalReceivedPurchaseValue:
            receivedPurchaseAggregate._sum.grandTotal ?? 0,
        },
        purchaseOrderStatus: {
          draft: purchaseOrderDraft,
          ordered: purchaseOrderOrdered,
          received: purchaseOrderReceived,
          cancelled: purchaseOrderCancelled,
        },
        latestPurchaseOrders: latestPurchaseOrders.map((purchaseOrder) => ({
          id: purchaseOrder.id,
          purchaseOrderNo: purchaseOrder.purchaseOrderNo,
          vendorId: purchaseOrder.vendorId,
          vendorName: purchaseOrder.vendor.name,
          buyerId: purchaseOrder.buyerId,
          buyerName: purchaseOrder.buyer?.name ?? null,
          status: purchaseOrder.status,
          orderDate: purchaseOrder.orderDate,
          grandTotal: purchaseOrder.grandTotal,
          totalItems: purchaseOrder.items.length,
          createdAt: purchaseOrder.createdAt,
        })),
      },
    };
  }

  async getInvoiceSummary() {
    const [
      totalInvoices,
      invoiceUnpaid,
      invoicePartial,
      invoicePaid,
      invoiceCancelled,
      unpaidInvoiceAggregate,
      partialInvoiceAggregate,
      paidInvoiceAggregate,
      cancelledInvoiceAggregate,
      latestInvoices,
    ] = await Promise.all([
      this.prisma.invoice.count(),

      this.prisma.invoice.count({
        where: {
          status: InvoiceStatus.UNPAID,
        },
      }),

      this.prisma.invoice.count({
        where: {
          status: InvoiceStatus.PARTIAL,
        },
      }),

      this.prisma.invoice.count({
        where: {
          status: InvoiceStatus.PAID,
        },
      }),

      this.prisma.invoice.count({
        where: {
          status: InvoiceStatus.CANCELLED,
        },
      }),

      this.prisma.invoice.aggregate({
        where: {
          status: InvoiceStatus.UNPAID,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.invoice.aggregate({
        where: {
          status: InvoiceStatus.PARTIAL,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.invoice.aggregate({
        where: {
          status: InvoiceStatus.PAID,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.invoice.aggregate({
        where: {
          status: InvoiceStatus.CANCELLED,
        },
        _sum: {
          grandTotal: true,
        },
      }),

      this.prisma.invoice.findMany({
        take: 10,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          customer: true,
          salesOrder: true,
        },
      }),
    ]);

    return {
      message: 'Invoice summary berhasil diambil',
      data: {
        overview: {
          totalInvoices,
          unpaid: invoiceUnpaid,
          partial: invoicePartial,
          paid: invoicePaid,
          cancelled: invoiceCancelled,
          totalUnpaidAmount: unpaidInvoiceAggregate._sum.grandTotal ?? 0,
          totalPartialAmount: partialInvoiceAggregate._sum.grandTotal ?? 0,
          totalPaidAmount: paidInvoiceAggregate._sum.grandTotal ?? 0,
          totalCancelledAmount: cancelledInvoiceAggregate._sum.grandTotal ?? 0,
        },
        invoiceStatus: {
          unpaid: invoiceUnpaid,
          partial: invoicePartial,
          paid: invoicePaid,
          cancelled: invoiceCancelled,
        },
        latestInvoices: latestInvoices.map((invoice) => ({
          id: invoice.id,
          invoiceNo: invoice.invoiceNo,
          salesOrderId: invoice.salesOrderId,
          salesOrderNo: invoice.salesOrder.salesOrderNo,
          customerId: invoice.customerId,
          customerName: invoice.customer.name,
          status: invoice.status,
          invoiceDate: invoice.invoiceDate,
          dueDate: invoice.dueDate,
          grandTotal: invoice.grandTotal,
          paidAt: invoice.paidAt,
          createdAt: invoice.createdAt,
        })),
      },
    };
  }

  async getPaymentSummary() {
    const [
      totalPayments,
      totalPaymentAmountAggregate,
      cashPayments,
      bankTransferPayments,
      giroPayments,
      otherPayments,
      cashAmountAggregate,
      bankTransferAmountAggregate,
      giroAmountAggregate,
      otherAmountAggregate,
      latestPayments,
    ] = await Promise.all([
      this.prisma.payment.count(),

      this.prisma.payment.aggregate({
        _sum: {
          amount: true,
        },
      }),

      this.prisma.payment.count({
        where: {
          method: PaymentMethod.CASH,
        },
      }),

      this.prisma.payment.count({
        where: {
          method: PaymentMethod.BANK_TRANSFER,
        },
      }),

      this.prisma.payment.count({
        where: {
          method: PaymentMethod.GIRO,
        },
      }),

      this.prisma.payment.count({
        where: {
          method: PaymentMethod.OTHER,
        },
      }),

      this.prisma.payment.aggregate({
        where: {
          method: PaymentMethod.CASH,
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.payment.aggregate({
        where: {
          method: PaymentMethod.BANK_TRANSFER,
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.payment.aggregate({
        where: {
          method: PaymentMethod.GIRO,
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.payment.aggregate({
        where: {
          method: PaymentMethod.OTHER,
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.payment.findMany({
        take: 10,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          customer: true,
          invoice: {
            include: {
              salesOrder: true,
            },
          },
        },
      }),
    ]);

    return {
      message: 'Payment summary berhasil diambil',
      data: {
        overview: {
          totalPayments,
          totalPaymentAmount: totalPaymentAmountAggregate._sum.amount ?? 0,
        },
        paymentByMethod: {
          cash: {
            total: cashPayments,
            amount: cashAmountAggregate._sum.amount ?? 0,
          },
          bankTransfer: {
            total: bankTransferPayments,
            amount: bankTransferAmountAggregate._sum.amount ?? 0,
          },
          giro: {
            total: giroPayments,
            amount: giroAmountAggregate._sum.amount ?? 0,
          },
          other: {
            total: otherPayments,
            amount: otherAmountAggregate._sum.amount ?? 0,
          },
        },
        latestPayments: latestPayments.map((payment) => ({
          id: payment.id,
          paymentNo: payment.paymentNo,
          invoiceId: payment.invoiceId,
          invoiceNo: payment.invoice.invoiceNo,
          salesOrderId: payment.invoice.salesOrderId,
          salesOrderNo: payment.invoice.salesOrder.salesOrderNo,
          customerId: payment.customerId,
          customerName: payment.customer.name,
          paymentDate: payment.paymentDate,
          amount: payment.amount,
          method: payment.method,
          note: payment.note,
          createdAt: payment.createdAt,
        })),
      },
    };
  }

  async getVendorPaymentSummary() {
    const [
      totalVendorPayments,
      totalVendorPaymentAmountAggregate,
      cashVendorPayments,
      bankTransferVendorPayments,
      giroVendorPayments,
      otherVendorPayments,
      cashAmountAggregate,
      bankTransferAmountAggregate,
      giroAmountAggregate,
      otherAmountAggregate,
      latestVendorPayments,
    ] = await Promise.all([
      this.prisma.vendorPayment.count(),

      this.prisma.vendorPayment.aggregate({
        _sum: {
          amount: true,
        },
      }),

      this.prisma.vendorPayment.count({
        where: {
          method: VendorPaymentMethod.CASH,
        },
      }),

      this.prisma.vendorPayment.count({
        where: {
          method: VendorPaymentMethod.BANK_TRANSFER,
        },
      }),

      this.prisma.vendorPayment.count({
        where: {
          method: VendorPaymentMethod.GIRO,
        },
      }),

      this.prisma.vendorPayment.count({
        where: {
          method: VendorPaymentMethod.OTHER,
        },
      }),

      this.prisma.vendorPayment.aggregate({
        where: {
          method: VendorPaymentMethod.CASH,
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.vendorPayment.aggregate({
        where: {
          method: VendorPaymentMethod.BANK_TRANSFER,
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.vendorPayment.aggregate({
        where: {
          method: VendorPaymentMethod.GIRO,
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.vendorPayment.aggregate({
        where: {
          method: VendorPaymentMethod.OTHER,
        },
        _sum: {
          amount: true,
        },
      }),

      this.prisma.vendorPayment.findMany({
        take: 10,
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          vendor: true,
          vendorBill: {
            include: {
              purchaseOrder: true,
            },
          },
        },
      }),
    ]);

    return {
      message: 'Vendor payment summary berhasil diambil',
      data: {
        overview: {
          totalVendorPayments,
          totalVendorPaymentAmount:
            totalVendorPaymentAmountAggregate._sum.amount ?? 0,
        },
        vendorPaymentByMethod: {
          cash: {
            total: cashVendorPayments,
            amount: cashAmountAggregate._sum.amount ?? 0,
          },
          bankTransfer: {
            total: bankTransferVendorPayments,
            amount: bankTransferAmountAggregate._sum.amount ?? 0,
          },
          giro: {
            total: giroVendorPayments,
            amount: giroAmountAggregate._sum.amount ?? 0,
          },
          other: {
            total: otherVendorPayments,
            amount: otherAmountAggregate._sum.amount ?? 0,
          },
        },
        latestVendorPayments: latestVendorPayments.map((vendorPayment) => ({
          id: vendorPayment.id,
          vendorPaymentNo: vendorPayment.vendorPaymentNo,
          vendorBillId: vendorPayment.vendorBillId,
          vendorBillNo: vendorPayment.vendorBill.vendorBillNo,
          purchaseOrderId: vendorPayment.vendorBill.purchaseOrderId,
          purchaseOrderNo:
            vendorPayment.vendorBill.purchaseOrder?.purchaseOrderNo ?? null,
          vendorId: vendorPayment.vendorId,
          vendorName: vendorPayment.vendor.name,
          paymentDate: vendorPayment.paymentDate,
          amount: vendorPayment.amount,
          method: vendorPayment.method,
          note: vendorPayment.note,
          createdAt: vendorPayment.createdAt,
        })),
      },
    };
  }
}
