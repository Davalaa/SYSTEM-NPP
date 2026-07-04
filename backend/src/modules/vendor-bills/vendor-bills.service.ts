import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PurchaseOrderStatus, VendorBillStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateVendorBillFromPurchaseOrderDto } from './dto/create-vendor-bill-from-purchase-order.dto';

@Injectable()
export class VendorBillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  async findAll() {
    return this.prisma.vendorBill.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        vendor: true,
        createdBy: true,
        vendorPayments: true,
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
    });
  }

  async findOne(id: string) {
    const vendorBill = await this.prisma.vendorBill.findUnique({
      where: {
        id,
      },
      include: {
        vendor: true,
        createdBy: true,
        vendorPayments: true,
        purchaseOrder: {
          include: {
            vendor: true,
            buyer: true,
            purchaseRequest: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    if (!vendorBill) {
      throw new NotFoundException('Vendor bill tidak ditemukan');
    }

    return vendorBill;
  }

  async createFromPurchaseOrder(
    purchaseOrderId: string,
    dto: CreateVendorBillFromPurchaseOrderDto,
    createdById: string,
  ) {
    const purchaseOrder = await this.prisma.purchaseOrder.findUnique({
      where: {
        id: purchaseOrderId,
      },
      include: {
        vendor: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!purchaseOrder) {
      throw new NotFoundException('Purchase order tidak ditemukan');
    }

    if (purchaseOrder.status !== PurchaseOrderStatus.RECEIVED) {
      throw new BadRequestException(
        'Vendor bill hanya bisa dibuat dari purchase order yang sudah RECEIVED',
      );
    }

    if (!purchaseOrder.items || purchaseOrder.items.length === 0) {
      throw new BadRequestException('Purchase order tidak memiliki item');
    }

    const existingVendorBill = await this.prisma.vendorBill.findFirst({
      where: {
        purchaseOrderId,
      },
    });

    if (existingVendorBill) {
      throw new BadRequestException(
        'Purchase order ini sudah pernah dibuatkan vendor bill',
      );
    }

    const vendorBillNo = `VB-${Date.now()}`;

    const vendorBill = await this.prisma.vendorBill.create({
      data: {
        vendorBillNo,
        purchaseOrderId,
        vendorId: purchaseOrder.vendorId,
        status: VendorBillStatus.UNPAID,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        subtotal: purchaseOrder.subtotal,
        discount: purchaseOrder.discount,
        tax: purchaseOrder.tax,
        grandTotal: purchaseOrder.grandTotal,
        note: dto.note,
        createdById,
      },
      include: {
        vendor: true,
        createdBy: true,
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
    });

    // Auto journal: Persediaan (D) vs Hutang Usaha (K)
    await this.accounting.journalVendorBillCreated(
      vendorBill.id,
      Number(vendorBill.grandTotal),
    );

    return {
      message: 'Vendor bill berhasil dibuat dari purchase order',
      vendorBill,
    };
  }

  async markPaid(id: string) {
    const vendorBill = await this.findOne(id);

    if (vendorBill.status !== VendorBillStatus.UNPAID) {
      throw new BadRequestException(
        'Hanya vendor bill dengan status UNPAID yang bisa ditandai PAID',
      );
    }

    const updatedVendorBill = await this.prisma.vendorBill.update({
      where: {
        id,
      },
      data: {
        status: VendorBillStatus.PAID,
        paidAt: new Date(),
      },
      include: {
        vendor: true,
        createdBy: true,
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
    });

    return {
      message: 'Vendor bill berhasil ditandai sebagai PAID',
      vendorBill: updatedVendorBill,
    };
  }

  async cancel(id: string) {
    const vendorBill = await this.findOne(id);

    if (
      vendorBill.status === VendorBillStatus.PAID ||
      vendorBill.status === VendorBillStatus.PARTIAL
    ) {
      throw new BadRequestException(
        'Vendor bill yang sudah menerima payment (PAID/PARTIAL) tidak bisa dibatalkan',
      );
    }

    if (vendorBill.status === VendorBillStatus.CANCELLED) {
      throw new BadRequestException('Vendor bill sudah berstatus CANCELLED');
    }

    const updatedVendorBill = await this.prisma.vendorBill.update({
      where: {
        id,
      },
      data: {
        status: VendorBillStatus.CANCELLED,
      },
      include: {
        vendor: true,
        createdBy: true,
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
    });

    return {
      message: 'Vendor bill berhasil dibatalkan',
      vendorBill: updatedVendorBill,
    };
  }
}
