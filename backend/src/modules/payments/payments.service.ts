import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, PaymentMethod, Prisma } from '@prisma/client';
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

    if (
      invoice.status !== InvoiceStatus.UNPAID &&
      invoice.status !== InvoiceStatus.PARTIAL
    ) {
      throw new BadRequestException(
        'Payment hanya bisa dibuat untuk invoice dengan status UNPAID atau PARTIAL',
      );
    }

    const paidSoFar = invoice.payments.reduce(
      (sum, p) => sum.plus(p.amount),
      new Prisma.Decimal(0),
    );
    const outstanding = new Prisma.Decimal(invoice.grandTotal).minus(paidSoFar);

    if (outstanding.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Invoice ini sudah lunas');
    }

    const amount =
      dto.amount !== undefined ? new Prisma.Decimal(dto.amount) : outstanding;

    if (amount.lessThanOrEqualTo(0)) {
      throw new BadRequestException(
        'Jumlah pembayaran harus lebih besar dari 0',
      );
    }

    if (amount.greaterThan(outstanding)) {
      throw new BadRequestException(
        `Jumlah pembayaran melebihi sisa tagihan invoice (sisa: ${outstanding.toFixed(2)})`,
      );
    }

    const paymentNo = `PAY-${Date.now()}`;
    const newStatus = amount.greaterThanOrEqualTo(outstanding)
      ? InvoiceStatus.PAID
      : InvoiceStatus.PARTIAL;

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          paymentNo,
          invoiceId: invoice.id,
          customerId: invoice.customerId,
          cashBankAccountId: dto.cashBankAccountId || null,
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
          status: newStatus,
          paidAt: newStatus === InvoiceStatus.PAID ? new Date() : null,
        },
        include: {
          customer: true,
          salesOrder: true,
          payments: true,
        },
      });

      // Auto journal: Bank Spesifik (D) vs Piutang Usaha (K)
      // Resolve cashBankAccountId → kode akun untuk jurnal
      let cashBankCode: string | undefined;
      if (dto.cashBankAccountId) {
        const bankAcc = await tx.chartOfAccount.findUnique({
          where: { id: dto.cashBankAccountId },
        });
        if (bankAcc) cashBankCode = bankAcc.code;
      }

      await this.accounting.journalPaymentReceived(
        payment.id,
        Number(amount),
        cashBankCode,
        createdById,
      );

      return {
        message:
          newStatus === InvoiceStatus.PAID
            ? 'Payment berhasil dibuat dan invoice berhasil ditandai PAID'
            : 'Payment berhasil dibuat dan invoice berstatus PARTIAL',
        payment,
        invoice: updatedInvoice,
      };
    });
  }
}
