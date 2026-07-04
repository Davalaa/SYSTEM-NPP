import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, SalesOrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateInvoiceFromSalesOrderDto } from './dto/create-invoice-from-sales-order.dto';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  async findAll() {
    return this.prisma.invoice.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        customer: true,
        createdBy: true,
        payments: true,
        salesOrder: {
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: {
        id,
      },
      include: {
        customer: true,
        createdBy: true,
        payments: true,
        salesOrder: {
          include: {
            customer: true,
            sales: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice tidak ditemukan');
    }

    return invoice;
  }

  async createFromSalesOrder(
    salesOrderId: string,
    dto: CreateInvoiceFromSalesOrderDto,
    createdById: string,
  ) {
    const salesOrder = await this.prisma.salesOrder.findUnique({
      where: {
        id: salesOrderId,
      },
      include: {
        customer: true,
        createdBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!salesOrder) {
      throw new NotFoundException('Sales order tidak ditemukan');
    }

    if (salesOrder.status !== SalesOrderStatus.CONFIRMED) {
      throw new BadRequestException(
        'Invoice hanya bisa dibuat dari sales order yang sudah CONFIRMED',
      );
    }

    if (!salesOrder.items || salesOrder.items.length === 0) {
      throw new BadRequestException('Sales order tidak memiliki item');
    }

    const existingInvoice = await this.prisma.invoice.findFirst({
      where: {
        salesOrderId,
      },
    });

    if (existingInvoice) {
      throw new BadRequestException(
        'Sales order ini sudah pernah dibuatkan invoice',
      );
    }

    const invoiceNo = `INV-${Date.now()}`;

    const invoice = await this.prisma.invoice.create({
      data: {
        invoiceNo,
        salesOrderId,
        customerId: salesOrder.customerId,
        status: InvoiceStatus.UNPAID,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        subtotal: salesOrder.subtotal,
        discount: salesOrder.discount,
        tax: salesOrder.tax,
        grandTotal: salesOrder.grandTotal,
        note: dto.note,
        createdById,
      },
      include: {
        customer: true,
        createdBy: true,
        salesOrder: {
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    // Auto journal: Piutang Usaha (D) vs Pendapatan Penjualan (K)
    await this.accounting.journalInvoiceCreated(
      invoice.id,
      Number(invoice.grandTotal),
      createdById,
    );

    return {
      message: 'Invoice berhasil dibuat dari sales order',
      invoice,
    };
  }

  async markPaid(id: string) {
    const invoice = await this.findOne(id);

    if (invoice.status !== InvoiceStatus.UNPAID) {
      throw new BadRequestException(
        'Hanya invoice dengan status UNPAID yang bisa ditandai PAID',
      );
    }

    const updatedInvoice = await this.prisma.invoice.update({
      where: {
        id,
      },
      data: {
        status: InvoiceStatus.PAID,
        paidAt: new Date(),
      },
      include: {
        customer: true,
        createdBy: true,
        salesOrder: {
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    return {
      message: 'Invoice berhasil ditandai sebagai PAID',
      invoice: updatedInvoice,
    };
  }

  async cancel(id: string) {
    const invoice = await this.findOne(id);

    if (
      invoice.status === InvoiceStatus.PAID ||
      invoice.status === InvoiceStatus.PARTIAL
    ) {
      throw new BadRequestException(
        'Invoice yang sudah menerima payment (PAID/PARTIAL) tidak bisa dibatalkan',
      );
    }

    if (invoice.status === InvoiceStatus.CANCELLED) {
      throw new BadRequestException('Invoice sudah berstatus CANCELLED');
    }

    const updatedInvoice = await this.prisma.invoice.update({
      where: {
        id,
      },
      data: {
        status: InvoiceStatus.CANCELLED,
      },
      include: {
        customer: true,
        createdBy: true,
        salesOrder: {
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    return {
      message: 'Invoice berhasil dibatalkan',
      invoice: updatedInvoice,
    };
  }
}
