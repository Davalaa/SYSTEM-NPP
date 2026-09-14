import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, VendorBillStatus, VendorPaymentMethod } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateVendorPaymentFromVendorBillDto } from './dto/create-vendor-payment-from-vendor-bill.dto';

@Injectable()
export class VendorPaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  async findAll() {
    return this.prisma.vendorPayment.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        vendor: true,
        createdBy: true,
        vendorBill: {
          include: {
            purchaseOrder: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const vendorPayment = await this.prisma.vendorPayment.findUnique({
      where: {
        id,
      },
      include: {
        vendor: true,
        createdBy: true,
        vendorBill: {
          include: {
            vendor: true,
            purchaseOrder: {
              include: {
                items: {
                  include: {
                    product: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!vendorPayment) {
      throw new NotFoundException('Vendor payment tidak ditemukan');
    }

    return vendorPayment;
  }

  async createFromVendorBill(
    vendorBillId: string,
    dto: CreateVendorPaymentFromVendorBillDto,
    createdById: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Kunci baris vendor bill ini dulu (FOR UPDATE) sebelum baca payment
      // yang sudah ada — sama alasannya kayak payments.service.ts: cegah 2
      // pembayaran nyaris bersamaan buat vendor bill yang sama sama-sama
      // lolos validasi "outstanding" dan bikin overpayment.
      await tx.$queryRaw`SELECT id FROM vendor_bills WHERE id = ${vendorBillId} FOR UPDATE`;

      const vendorBill = await tx.vendorBill.findUnique({
        where: {
          id: vendorBillId,
        },
        include: {
          vendor: true,
          vendorPayments: true,
          purchaseOrder: true,
        },
      });

      if (!vendorBill) {
        throw new NotFoundException('Vendor bill tidak ditemukan');
      }

      if (
        vendorBill.status !== VendorBillStatus.UNPAID &&
        vendorBill.status !== VendorBillStatus.PARTIAL
      ) {
        throw new BadRequestException(
          'Vendor payment hanya bisa dibuat untuk vendor bill dengan status UNPAID atau PARTIAL',
        );
      }

      const paidSoFar = vendorBill.vendorPayments.reduce(
        (sum, p) => sum.plus(p.amount),
        new Prisma.Decimal(0),
      );
      const outstanding = new Prisma.Decimal(vendorBill.grandTotal).minus(
        paidSoFar,
      );

      if (outstanding.lessThanOrEqualTo(0)) {
        throw new BadRequestException('Vendor bill ini sudah lunas');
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
          `Jumlah pembayaran melebihi sisa tagihan vendor bill (sisa: ${outstanding.toFixed(2)})`,
        );
      }

      const vendorPaymentNo = `VPAY-${Date.now()}`;
      const newStatus = amount.greaterThanOrEqualTo(outstanding)
        ? VendorBillStatus.PAID
        : VendorBillStatus.PARTIAL;

      const vendorPayment = await tx.vendorPayment.create({
        data: {
          vendorPaymentNo,
          vendorBillId: vendorBill.id,
          vendorId: vendorBill.vendorId,
          cashBankAccountId: dto.cashBankAccountId || null,
          paymentDate: dto.paymentDate ? new Date(dto.paymentDate) : new Date(),
          amount,
          method: dto.method ?? VendorPaymentMethod.BANK_TRANSFER,
          note: dto.note,
          createdById,
        },
        include: {
          vendor: true,
          createdBy: true,
          vendorBill: {
            include: {
              purchaseOrder: true,
            },
          },
        },
      });

      const updatedVendorBill = await tx.vendorBill.update({
        where: {
          id: vendorBill.id,
        },
        data: {
          status: newStatus,
          paidAt: newStatus === VendorBillStatus.PAID ? new Date() : null,
        },
        include: {
          vendor: true,
          purchaseOrder: true,
          vendorPayments: true,
        },
      });

      // Auto journal: Hutang Usaha (D) vs Bank Spesifik (K)
      let cashBankCode: string | undefined;
      if (dto.cashBankAccountId) {
        const bankAcc = await tx.chartOfAccount.findUnique({
          where: { id: dto.cashBankAccountId },
        });
        if (bankAcc) cashBankCode = bankAcc.code;
      }

      await this.accounting.journalVendorPaymentMade(
        vendorPayment.id,
        Number(amount),
        cashBankCode,
        createdById,
        tx,
      );

      return {
        message:
          newStatus === VendorBillStatus.PAID
            ? 'Vendor payment berhasil dibuat dan vendor bill berhasil ditandai PAID'
            : 'Vendor payment berhasil dibuat dan vendor bill berstatus PARTIAL',
        vendorPayment,
        vendorBill: updatedVendorBill,
      };
    });
  }
}
