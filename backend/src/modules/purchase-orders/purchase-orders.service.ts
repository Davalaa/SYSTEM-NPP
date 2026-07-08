import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PurchaseOrderStatus, StockMovementType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveBaseQuantity } from '../inventory/unit-conversion.helper';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { ReceivePurchaseOrderDto } from './dto/receive-purchase-order.dto';

@Injectable()
export class PurchaseOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.purchaseOrder.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        vendor: true,
        buyer: true,
        createdBy: true,
        vendorBills: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const purchaseOrder = await this.prisma.purchaseOrder.findUnique({
      where: {
        id,
      },
      include: {
        vendor: true,
        buyer: true,
        createdBy: true,
        vendorBills: true,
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

    return purchaseOrder;
  }

  /** Buat PO langsung tanpa Purchase Request. */
  async create(dto: CreatePurchaseOrderDto, createdById: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: dto.vendorId },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor tidak ditemukan');
    }

    const products = await this.prisma.product.findMany({
      where: { id: { in: dto.items.map((i) => i.productId) } },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of dto.items) {
      if (!productMap.has(item.productId)) {
        throw new BadRequestException(
          `Product tidak ditemukan: ${item.productId}`,
        );
      }
    }

    const calculatedItems = await Promise.all(
      dto.items.map(async (item) => {
        const product = productMap.get(item.productId)!;
        const unit = item.unit || product.unit;
        const discountPct = item.discount ?? 0;
        const total = item.quantity * item.price * (1 - discountPct / 100);
        const baseQuantity = await resolveBaseQuantity(
          this.prisma,
          item.productId,
          unit,
          item.quantity,
          product.name,
        );

        return {
          productId: item.productId,
          unit,
          quantity: item.quantity,
          baseQuantity,
          price: item.price,
          discount: discountPct,
          total,
        };
      }),
    );

    const subtotal = calculatedItems.reduce((sum, i) => sum + i.total, 0);
    const discount = dto.discount ?? 0;
    const grandTotal = subtotal - discount;

    const purchaseOrder = await this.prisma.purchaseOrder.create({
      data: {
        purchaseOrderNo: `PO-${Date.now()}`,
        vendorId: dto.vendorId,
        buyerId: createdById,
        createdById,
        status: PurchaseOrderStatus.DRAFT,
        orderDate: dto.orderDate ? new Date(dto.orderDate) : new Date(),
        subtotal,
        discount,
        tax: 0,
        grandTotal,
        note: dto.note,
        items: {
          create: calculatedItems,
        },
      },
      include: {
        vendor: true,
        buyer: true,
        createdBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    return {
      message: 'Purchase order berhasil dibuat',
      purchaseOrder,
    };
  }

  async markAsOrdered(id: string) {
    const purchaseOrder = await this.findOne(id);

    if (purchaseOrder.status !== PurchaseOrderStatus.DRAFT) {
      throw new BadRequestException(
        'Hanya purchase order dengan status DRAFT yang bisa diubah menjadi ORDERED',
      );
    }

    return this.prisma.purchaseOrder.update({
      where: {
        id,
      },
      data: {
        status: PurchaseOrderStatus.ORDERED,
      },
      include: {
        vendor: true,
        buyer: true,
        createdBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }

  async receive(
    id: string,
    dto: ReceivePurchaseOrderDto,
    receivedById: string,
  ) {
    const purchaseOrder = await this.prisma.purchaseOrder.findUnique({
      where: {
        id,
      },
      include: {
        items: true,
      },
    });

    if (!purchaseOrder) {
      throw new NotFoundException('Purchase order tidak ditemukan');
    }

    if (purchaseOrder.status !== PurchaseOrderStatus.ORDERED) {
      throw new BadRequestException(
        'Hanya purchase order dengan status ORDERED yang bisa diterima',
      );
    }

    if (!purchaseOrder.items || purchaseOrder.items.length === 0) {
      throw new BadRequestException('Purchase order tidak memiliki item');
    }

    const warehouse = await this.prisma.warehouse.findUnique({
      where: {
        id: dto.warehouseId,
      },
    });

    if (!warehouse) {
      throw new NotFoundException('Warehouse tidak ditemukan');
    }

    return this.prisma.$transaction(async (tx) => {
      for (const item of purchaseOrder.items) {
        const quantity = item.baseQuantity || item.quantity;

        await tx.stockBalance.upsert({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: dto.warehouseId,
            },
          },
          update: {
            quantity: {
              increment: quantity,
            },
          },
          create: {
            productId: item.productId,
            warehouseId: dto.warehouseId,
            quantity,
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            warehouseId: dto.warehouseId,
            type: StockMovementType.IN,
            quantity,
            referenceNo: purchaseOrder.purchaseOrderNo,
            createdById: receivedById,
            note:
              dto.note ??
              `Barang masuk dari purchase order ${purchaseOrder.purchaseOrderNo}`,
          },
        });
      }

      const updatedPurchaseOrder = await tx.purchaseOrder.update({
        where: {
          id,
        },
        data: {
          status: PurchaseOrderStatus.RECEIVED,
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
      });

      return {
        message:
          'Purchase order berhasil diterima dan stok berhasil ditambahkan',
        purchaseOrder: updatedPurchaseOrder,
      };
    });
  }

  async cancel(id: string) {
    const purchaseOrder = await this.findOne(id);

    if (purchaseOrder.status === PurchaseOrderStatus.RECEIVED) {
      throw new BadRequestException(
        'Purchase order yang sudah RECEIVED tidak bisa dibatalkan',
      );
    }

    return this.prisma.purchaseOrder.update({
      where: {
        id,
      },
      data: {
        status: PurchaseOrderStatus.CANCELLED,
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
    });
  }
}
