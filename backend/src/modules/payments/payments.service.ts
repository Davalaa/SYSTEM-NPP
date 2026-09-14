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
    return this.prisma.$transaction(async (tx) => {
      // Kunci baris invoice ini dulu (FOR UPDATE) sebelum baca payment yang
      // sudah ada — supaya kalau ada 2 request bayar invoice yang sama
      // nyaris bersamaan (double-klik, retry jaringan), request kedua wajib
      // nunggu request pertama commit dulu baru boleh baca "outstanding".
      // Tanpa ini, dua-duanya bisa baca outstanding yang sama dan
      // sama-sama lolos validasi → overpayment / dobel bayar.
      await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invoiceId} FOR UPDATE`;

      const invoice = await tx.invoice.findUnique({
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

      // "Lunas" dihitung dari kas yang diterima DITAMBAH PPh 22/23 yang
      // dipotong customer di setiap payment sebelumnya — bukan cuma
      // `amount` mentah. Kalau ini kelewatan, invoice yang sebenarnya sudah
      // lunas (sisanya ketutup potongan pajak) akan keliatan seolah masih
      // ada sisa tagihan.
      const paidSoFar = invoice.payments.reduce(
        (sum, p) => sum.plus(p.amount).plus(p.pphWithheldAmount ?? 0),
        new Prisma.Decimal(0),
      );
      const outstanding = new Prisma.Decimal(invoice.grandTotal).minus(paidSoFar);

      if (outstanding.lessThanOrEqualTo(0)) {
        throw new BadRequestException('Invoice ini sudah lunas');
      }

      const pphWithheldAmount = dto.pphWithheldAmount
        ? new Prisma.Decimal(dto.pphWithheldAmount)
        : new Prisma.Decimal(0);

      if (pphWithheldAmount.greaterThan(0) && !dto.pphWithheldType) {
        throw new BadRequestException(
          'Jenis PPh (22/23) wajib dipilih kalau ada potongan pajak',
        );
      }

      const amount =
        dto.amount !== undefined
          ? new Prisma.Decimal(dto.amount)
          : outstanding.minus(pphWithheldAmount);

      if (amount.lessThan(0)) {
        throw new BadRequestException(
          'Jumlah pembayaran tidak boleh negatif',
        );
      }

      const totalSettled = amount.plus(pphWithheldAmount);

      if (totalSettled.lessThanOrEqualTo(0)) {
        throw new BadRequestException(
          'Jumlah pembayaran harus lebih besar dari 0',
        );
      }

      if (totalSettled.greaterThan(outstanding)) {
        throw new BadRequestException(
          `Jumlah pembayaran + potongan pajak melebihi sisa tagihan invoice (sisa: ${outstanding.toFixed(2)})`,
        );
      }

      const paymentNo = `PAY-${Date.now()}`;
      const newStatus = totalSettled.greaterThanOrEqualTo(outstanding)
        ? InvoiceStatus.PAID
        : InvoiceStatus.PARTIAL;

      const payment = await tx.payment.create({
        data: {
          paymentNo,
          invoiceId: invoice.id,
          customerId: invoice.customerId,
          cashBankAccountId: dto.cashBankAccountId || null,
          paymentDate: dto.paymentDate ? new Date(dto.paymentDate) : new Date(),
          amount,
          pphWithheldType: dto.pphWithheldType,
          pphWithheldAmount: pphWithheldAmount.greaterThan(0) ? pphWithheldAmount : null,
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
        tx,
        pphWithheldAmount.greaterThan(0) && dto.pphWithheldType
          ? { type: dto.pphWithheldType, amount: Number(pphWithheldAmount) }
          : undefined,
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
