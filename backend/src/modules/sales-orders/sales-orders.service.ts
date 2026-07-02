import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  QuotationStatus,
  SalesOrderStatus,
  StockMovementType,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SalesOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private generateSalesOrderNo() {
    return `SO-${Date.now()}`;
  }

  async findAll() {
    return this.prisma.salesOrder.findMany({
      include: {
        quotation: true,
        customer: true,
        sales: true,
        createdBy: true,
        confirmedBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const salesOrder = await this.prisma.salesOrder.findUnique({
      where: { id },
      include: {
        quotation: true,
        customer: true,
        sales: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!salesOrder) {
      throw new NotFoundException('Sales Order tidak ditemukan');
    }

    return salesOrder;
  }

  async convertFromQuotation(quotationId: string, createdById: string) {
    const quotation = await this.prisma.quotation.findUnique({
      where: { id: quotationId },
      include: {
        items: true,
      },
    });

    if (!quotation) {
      throw new NotFoundException('Quotation tidak ditemukan');
    }

    if (quotation.status !== QuotationStatus.APPROVED) {
      throw new BadRequestException(
        'Hanya quotation APPROVED yang bisa dikonversi menjadi Sales Order',
      );
    }

    const existingSalesOrder = await this.prisma.salesOrder.findFirst({
      where: {
        quotationId,
      },
    });

    if (existingSalesOrder) {
      throw new BadRequestException(
        'Quotation ini sudah pernah dikonversi menjadi Sales Order',
      );
    }

    if (!quotation.items || quotation.items.length === 0) {
      throw new BadRequestException('Quotation tidak memiliki item');
    }

    return this.prisma.$transaction(async (tx) => {
      const salesOrder = await tx.salesOrder.create({
        data: {
          salesOrderNo: this.generateSalesOrderNo(),
          quotationId: quotation.id,
          customerId: quotation.customerId,
          salesId: quotation.salesId,
          createdById,
          status: SalesOrderStatus.DRAFT,
          subtotal: quotation.subtotal,
          discount: quotation.discount,
          tax: quotation.tax,
          grandTotal: quotation.grandTotal,
          note: `Dibuat dari quotation ${quotation.quotationNo}`,
          items: {
            create: quotation.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              price: item.price,
              discount: item.discount,
              total: item.total,
            })),
          },
        },
        include: {
          quotation: true,
          customer: true,
          sales: true,
          createdBy: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      await tx.quotation.update({
        where: { id: quotation.id },
        data: {
          status: QuotationStatus.CONVERTED,
        },
      });

      return salesOrder;
    });
  }

  async confirm(
    id: string,
    warehouseId: string,
    confirmedById: string,
    note?: string,
  ) {
    const salesOrder = await this.findOne(id);

    if (salesOrder.status !== SalesOrderStatus.DRAFT) {
      throw new BadRequestException(
        'Hanya Sales Order DRAFT yang bisa dikonfirmasi',
      );
    }

    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: warehouseId },
    });

    if (!warehouse) {
      throw new BadRequestException('Warehouse/Gudang tidak ditemukan');
    }

    if (!salesOrder.items || salesOrder.items.length === 0) {
      throw new BadRequestException('Sales Order tidak memiliki item');
    }

    for (const item of salesOrder.items) {
      const stockBalance = await this.prisma.stockBalance.findUnique({
        where: {
          productId_warehouseId: {
            productId: item.productId,
            warehouseId,
          },
        },
      });

      if (!stockBalance) {
        throw new BadRequestException(
          `Stok produk ${
            item.product?.name || item.productId
          } di gudang ini belum tersedia`,
        );
      }

      if (stockBalance.quantity < item.quantity) {
        throw new BadRequestException(
          `Stok produk ${
            item.product?.name || item.productId
          } tidak mencukupi. Stok tersedia: ${
            stockBalance.quantity
          }, dibutuhkan: ${item.quantity}`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      for (const item of salesOrder.items) {
        await tx.stockBalance.update({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId,
            },
          },
          data: {
            quantity: {
              decrement: item.quantity,
            },
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            warehouseId,
            type: StockMovementType.OUT,
            quantity: item.quantity,
            referenceNo: salesOrder.salesOrderNo,
            createdById: confirmedById,
            note:
              note ||
              `Stock out otomatis dari Sales Order ${salesOrder.salesOrderNo}`,
          },
        });
      }

      return tx.salesOrder.update({
        where: { id },
        data: {
          status: SalesOrderStatus.CONFIRMED,
          confirmedById,
          confirmedAt: new Date(),
          note: note || salesOrder.note,
        },
        include: {
          quotation: true,
          customer: true,
          sales: true,
          createdBy: true,
          confirmedBy: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      });
    });
  }

  async cancel(id: string, note?: string) {
    const salesOrder = await this.findOne(id);

    if (salesOrder.status === SalesOrderStatus.CANCELLED) {
      throw new BadRequestException('Sales Order sudah dibatalkan');
    }

    if (salesOrder.status === SalesOrderStatus.CONFIRMED) {
      throw new BadRequestException(
        'Sales Order yang sudah CONFIRMED tidak bisa dibatalkan dari endpoint ini',
      );
    }

    return this.prisma.salesOrder.update({
      where: { id },
      data: {
        status: SalesOrderStatus.CANCELLED,
        note: note || salesOrder.note,
      },
      include: {
        quotation: true,
        customer: true,
        sales: true,
        createdBy: true,
        confirmedBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }
}
