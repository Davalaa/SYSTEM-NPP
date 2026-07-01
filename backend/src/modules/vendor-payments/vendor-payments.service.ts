import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  VendorBillStatus,
  VendorPaymentMethod,
} from '@prisma/client';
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
    const vendorBill = await this.prisma.vendorBill.findUnique({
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

    if (vendorBill.status !== VendorBillStatus.UNPAID) {
      throw new BadRequestException(
        'Vendor payment hanya bisa dibuat untuk vendor bill dengan status UNPAID',
      );
    }

    if (vendorBill.vendorPayments && vendorBill.vendorPayments.length > 0) {
      throw new BadRequestException(
        'Vendor bill ini sudah memiliki data vendor payment',
      );
    }

    const vendorPaymentNo = `VPAY-${Date.now()}`;
    const amount = vendorBill.grandTotal;

    return this.prisma.$transaction(async (tx) => {
      const vendorPayment = await tx.vendorPayment.create({
        data: {
          vendorPaymentNo,
          vendorBillId: vendorBill.id,
          vendorId: vendorBill.vendorId,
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
          status: VendorBillStatus.PAID,
          paidAt: new Date(),
        },
        include: {
          vendor: true,
          purchaseOrder: true,
          vendorPayments: true,
        },
      });

      // Auto journal: Hutang Usaha (D) vs Bank (K)
      await this.accounting.journalVendorPaymentMade(
        vendorPayment.id,
        Number(amount),
        createdById,
      );

      return {
        message:
          'Vendor payment berhasil dibuat dan vendor bill berhasil ditandai PAID',
        vendorPayment,
        vendorBill: updatedVendorBill,
      };
    });
  }
}