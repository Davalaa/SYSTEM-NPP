import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PurchaseOrderStatus, VendorBillStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveBaseQuantity } from '../inventory/unit-conversion.helper';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { generateDocNo } from '../../common/doc-number.helper';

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

    // Format: {seq}/PB/{MMYY} — contoh: 0370/PB/0726
    // Kode 'PB' = Pembelian, urut reset setiap bulan.
    const orderDate = dto.orderDate ? new Date(dto.orderDate) : new Date();

    const purchaseOrder = await this.prisma.$transaction(async (tx) => {
      const purchaseOrderNo = await generateDocNo({
        prisma: tx,
        docCode: 'PB',
        fieldName: 'purchaseOrderNo',
        tableName: 'purchase_orders',
        date: orderDate,
      });

      return tx.purchaseOrder.create({
        data: {
          purchaseOrderNo,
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

  /**
   * Progress penerimaan per item PO: dipesan vs sudah ditagih (via Vendor
   * Bill non-cancelled) vs sisa. Dipakai tombol Monitor & modal Buat Vendor
   * Bill (untuk tahu sisa qty yang masih boleh ditagih per baris).
   */
  async getReceivingProgress(id: string) {
    const purchaseOrder = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        items: { include: { product: { include: { unitConversions: true } } } },
        vendorBills: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!purchaseOrder) {
      throw new NotFoundException('Purchase order tidak ditemukan');
    }

    const billItems = await this.prisma.vendorBillItem.findMany({
      where: {
        purchaseOrderItemId: { in: purchaseOrder.items.map((i) => i.id) },
        vendorBill: { status: { not: VendorBillStatus.CANCELLED } },
      },
    });

    const receivedByItemId = new Map<string, number>();
    for (const bi of billItems) {
      if (!bi.purchaseOrderItemId) continue;
      receivedByItemId.set(
        bi.purchaseOrderItemId,
        (receivedByItemId.get(bi.purchaseOrderItemId) ?? 0) +
          (bi.baseQuantity || bi.quantity),
      );
    }

    const items = purchaseOrder.items.map((item) => {
      const orderedQty = item.baseQuantity || item.quantity;
      const receivedQty = receivedByItemId.get(item.id) ?? 0;
      return {
        purchaseOrderItemId: item.id,
        productId: item.productId,
        productName: item.product.name,
        // unit: satuan asli yang dipilih waktu bikin PO (mis. "Box") — dipakai
        // sebagai default pilihan satuan di form penerimaan.
        unit: item.unit || item.product.unit,
        // baseUnit + unitConversions: satuan dasar produk (mis. "Strip") dan
        // daftar konversinya — dipakai frontend buat convert orderedQty/
        // receivedQty/remainingQty (SELALU dalam baseUnit di bawah ini) ke
        // satuan mana pun yang dipilih user, supaya angka & label yang
        // ditampilkan selalu konsisten.
        baseUnit: item.product.unit,
        unitConversions: item.product.unitConversions.map((c) => ({
          unitName: c.unitName,
          conversionFactor: Number(c.conversionFactor),
          isBase: c.isBase,
        })),
        orderedQty,
        receivedQty,
        remainingQty: Math.max(0, orderedQty - receivedQty),
      };
    });

    return {
      purchaseOrderId: purchaseOrder.id,
      purchaseOrderNo: purchaseOrder.purchaseOrderNo,
      status: purchaseOrder.status,
      items,
      vendorBills: purchaseOrder.vendorBills.map((vb) => ({
        id: vb.id,
        vendorBillNo: vb.vendorBillNo,
        vendorInvoiceNo: vb.vendorInvoiceNo,
        billDate: vb.billDate,
        status: vb.status,
        grandTotal: vb.grandTotal,
      })),
    };
  }

  async cancel(id: string) {
    const purchaseOrder = await this.findOne(id);

    if (
      purchaseOrder.status === PurchaseOrderStatus.RECEIVED ||
      purchaseOrder.status === PurchaseOrderStatus.PARTIALLY_RECEIVED
    ) {
      throw new BadRequestException(
        'Purchase order yang sudah ada penerimaan barang (RECEIVED/PARTIALLY_RECEIVED) tidak bisa dibatalkan',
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
