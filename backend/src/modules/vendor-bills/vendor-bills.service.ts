import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PurchaseOrderStatus, VendorBillStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { stockIn } from '../inventory/stock.helper';
import {
  getConversionFactor,
  resolveBaseQuantity,
} from '../inventory/unit-conversion.helper';
import { CreateVendorBillDto } from './dto/create-vendor-bill.dto';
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
        warehouse: true,
        createdBy: true,
        vendorPayments: true,
        purchaseRequest: true,
        items: {
          include: {
            product: true,
          },
        },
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
        warehouse: true,
        createdBy: true,
        vendorPayments: true,
        purchaseRequest: true,
        items: {
          include: {
            product: true,
          },
        },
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

  /**
   * Input faktur vendor langsung (tanpa harus lewat PO) — sekaligus
   * penerimaan barang: stok masuk per batch berdasarkan item faktur.
   * Vendor bisa mengirim sebagian dari PR (tergantung stok mereka),
   * jadi item diinput sesuai faktur yang datang, bukan sesuai PR.
   * Pembayaran ke vendor selalu berdasarkan faktur ini.
   */
  async create(dto: CreateVendorBillDto, createdById: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: dto.vendorId },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor tidak ditemukan');
    }

    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: dto.warehouseId },
    });
    if (!warehouse) {
      throw new BadRequestException('Gudang tidak ditemukan');
    }

    if (dto.purchaseRequestId) {
      const pr = await this.prisma.purchaseRequest.findUnique({
        where: { id: dto.purchaseRequestId },
      });
      if (!pr) {
        throw new BadRequestException('Purchase request tidak ditemukan');
      }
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

    // Hitung total per item: qty * harga * (1 - disc%) + PPN per item
    const calculatedItems = await Promise.all(
      dto.items.map(async (item) => {
        const product = productMap.get(item.productId)!;
        const unit = item.unit || product.unit;
        const discountPct = item.discount ?? 0;
        const lineTotal = item.quantity * item.price * (1 - discountPct / 100);
        const taxRate = item.taxRate ?? 0;
        const taxAmount = lineTotal * (taxRate / 100);
        const factor = await getConversionFactor(
          this.prisma,
          item.productId,
          unit,
          product.name,
        );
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
          basePrice: item.price / factor,
          baseUnit: product.unit,
          price: item.price,
          discount: discountPct,
          taxRate,
          taxAmount,
          expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
          batchNumber: item.batchNumber?.trim() || null,
          total: lineTotal,
        };
      }),
    );

    const subtotal = calculatedItems.reduce((sum, i) => sum + i.total, 0);
    const totalItemTax = calculatedItems.reduce(
      (sum, i) => sum + i.taxAmount,
      0,
    );
    const discount = dto.discount ?? 0;
    const grandTotal = subtotal - discount + totalItemTax;

    const vendorBillNo = `VB-${Date.now()}`;

    const vendorBill = await this.prisma.$transaction(async (tx) => {
      const bill = await tx.vendorBill.create({
        data: {
          vendorBillNo,
          vendorInvoiceNo: dto.vendorInvoiceNo,
          vendorId: dto.vendorId,
          warehouseId: dto.warehouseId,
          purchaseRequestId: dto.purchaseRequestId,
          status: VendorBillStatus.UNPAID,
          billDate: dto.billDate ? new Date(dto.billDate) : new Date(),
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
          subtotal,
          discount,
          tax: totalItemTax,
          grandTotal,
          note: dto.note,
          createdById,
          items: {
            create: calculatedItems.map(
              ({ basePrice, baseUnit, ...item }) => item,
            ),
          },
        },
        include: {
          vendor: true,
          warehouse: true,
          createdBy: true,
          purchaseRequest: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      // Stok masuk per item faktur (dengan ED & batch)
      for (const item of calculatedItems) {
        const product = productMap.get(item.productId)!;
        await stockIn(tx, {
          productId: item.productId,
          warehouseId: dto.warehouseId,
          quantity: item.baseQuantity,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate,
          unit: item.baseUnit,
          price: item.basePrice,
          referenceNo: bill.vendorBillNo,
          note: `Penerimaan barang dari faktur vendor ${
            dto.vendorInvoiceNo || bill.vendorBillNo
          } (${vendor.name}) - ${product.name}`,
          createdById,
        });
      }

      return bill;
    });

    // Auto journal: Persediaan (D) vs Hutang Usaha (K)
    await this.accounting.journalVendorBillCreated(
      vendorBill.id,
      Number(vendorBill.grandTotal),
      createdById,
    );

    return {
      message:
        'Faktur vendor berhasil dicatat dan stok barang masuk ke gudang',
      vendorBill,
    };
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
        // Salin item PO agar bentuk faktur seragam dengan input langsung.
        // Stok TIDAK masuk lagi di sini (sudah masuk saat PO di-receive).
        items: {
          create: purchaseOrder.items.map((item) => ({
            productId: item.productId,
            unit: item.unit || item.product.unit,
            quantity: item.quantity,
            baseQuantity: item.baseQuantity || item.quantity,
            price: item.price,
            discount: item.discount,
            total: item.total,
          })),
        },
      },
      include: {
        vendor: true,
        createdBy: true,
        items: {
          include: {
            product: true,
          },
        },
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
