import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, PaymentMethod } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreatePaymentFromInvoiceDto } from './dto/create-payment-from-invoice.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  async findAll() {
    return this.prisma.payment.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        customer: true,
        createdBy: true,
        invoice: {
          include: {
            salesOrder: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: {
        id,
      },
      include: {
        customer: true,
        createdBy: true,
        invoice: {
          include: {
            customer: true,
            salesOrder: true,
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment tidak ditemukan');
    }

    return payment;
  }

  async createFromInvoice(
    invoiceId: string,
    dto: CreatePaymentFromInvoiceDto,
    createdById: string,
  ) {
    const invoice = await this.prisma.invoice.findUnique({
      where: {
        id: invoiceId,
      },
      include: {
        customer: true,
        salesOrder: true,
        payments: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice tidak ditemukan');
    }

    if (invoice.status !== InvoiceStatus.UNPAID) {
      throw new BadRequestException(
        'Payment hanya bisa dibuat untuk invoice dengan status UNPAID',
      );
    }

    if (invoice.payments && invoice.payments.length > 0) {
      throw new BadRequestException(
        'Invoice ini sudah memiliki data payment',
      );
    }

    const paymentNo = `PAY-${Date.now()}`;
    const amount = invoice.grandTotal;

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          paymentNo,
          invoiceId: invoice.id,
          customerId: invoice.customerId,
          paymentDate: dto.paymentDate ? new Date(dto.paymentDate) : new Date(),
          amount,
          method: dto.method ?? PaymentMethod.BANK_TRANSFER,
          note: dto.note,
          createdById,
        },
        include: {
          customer: true,
          createdBy: true,
          invoice: {
            include: {
              salesOrder: true,
            },
          },
        },
      });

      const updatedInvoice = await tx.invoice.update({
        where: {
          id: invoice.id,
        },
        data: {
          status: InvoiceStatus.PAID,
          paidAt: new Date(),
        },
        include: {
          customer: true,
          salesOrder: true,
          payments: true,
        },
      });

      // Auto journal: Bank (D) vs Piutang Usaha (K)
      await this.accounting.journalPaymentReceived(
        payment.id,
        Number(amount),
        createdById,
      );

      return {
        message: 'Payment berhasil dibuat dan invoice berhasil ditandai PAID',
        payment,
        invoice: updatedInvoice,
      };
    });
  }
}