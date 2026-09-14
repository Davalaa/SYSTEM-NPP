import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, QuotationStatus, SalesOrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveBaseQuantity } from '../inventory/unit-conversion.helper';
import { CreateSalesOrderDto } from './dto/create-sales-order.dto';
import { UpdateSalesOrderDto } from './dto/update-sales-order.dto';
import { generateDocNo } from '../../common/doc-number.helper';

@Injectable()
export class SalesOrdersService {
  constructor(private readonly prisma: PrismaService) { }

  private async generateSalesOrderNo(prismaClient: any, date?: Date) {
    return generateDocNo({
      prisma: prismaClient,
      docCode: 'SO',
      fieldName: 'salesOrderNo',
      tableName: 'sales_orders',
      date,
    });
  }


  // Hitung total per item: qty * harga * (1 - disc%) + PPN per item
  private async buildItems(items: CreateSalesOrderDto['items'], createdById?: string) {
    const products = await this.prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) } },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of items) {
      if (!productMap.has(item.productId)) {
        throw new BadRequestException(
          `Product tidak ditemukan: ${item.productId}`,
        );
      }
    }

    const calculatedItems = await Promise.all(
      items.map(async (item) => {
        const product = productMap.get(item.productId)!;
        const unit = item.unit || product.unit;
        const discountPct = item.discount ?? 0;
        const lineTotal = item.quantity * item.price * (1 - discountPct / 100);
        const taxRate = item.taxRate ?? 0;
        const taxAmount = lineTotal * (taxRate / 100);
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
          taxRate,
          taxAmount,
          expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
          batchNumber: item.batchNumber?.trim() || null,
          total: lineTotal,
          createdById: createdById || null,
        };
      }),
    );

    const subtotal = calculatedItems.reduce((sum, i) => sum + i.total, 0);
    const totalItemTax = calculatedItems.reduce(
      (sum, i) => sum + i.taxAmount,
      0,
    );

    return { calculatedItems, subtotal, totalItemTax };
  }

  /**
   * Buat sales order manual dari form order rumah sakit.
   * Isinya boleh berbeda dari SPH — RS menyesuaikan ketentuan mereka.
   */
  async create(dto: CreateSalesOrderDto, createdById: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
    });
    if (!customer) {
      throw new BadRequestException('Customer tidak ditemukan');
    }

    if (dto.quotationId) {
      const quotation = await this.prisma.quotation.findUnique({
        where: { id: dto.quotationId },
      });
      if (!quotation) {
        throw new BadRequestException('Quotation/SPH tidak ditemukan');
      }
    }

    const { calculatedItems, subtotal, totalItemTax } = await this.buildItems(
      dto.items,
      createdById,
    );
    const discount = dto.discount ?? 0;
    const taxRate = dto.tax ?? 0;
    const afterDiscount = Math.max(0, Number(subtotal) - Number(discount));
    const globalTaxAmount = afterDiscount * (Number(taxRate) / 100);
    const grandTotal = afterDiscount + Number(totalItemTax) + globalTaxAmount;

    return this.prisma.$transaction(async (tx) => {
      return tx.salesOrder.create({
        data: {
          salesOrderNo: await this.generateSalesOrderNo(
            tx,
            dto.orderDate ? new Date(dto.orderDate) : undefined,
          ),
          quotationId: dto.quotationId,
          customerId: dto.customerId,
          salesId: dto.salesId,
          warehouseId: dto.warehouseId,
          channel: dto.channel || 'REGULER',
          createdById,
          status: SalesOrderStatus.DRAFT,
          orderDate: dto.orderDate ? new Date(dto.orderDate) : new Date(),
          subtotal,
          discount,
          tax: taxRate,
          grandTotal,
          note: dto.note,
          items: {
            create: calculatedItems,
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
    });
  }

  /** Edit sales order DRAFT (menyesuaikan form order dari rumah sakit) */
  async update(id: string, dto: UpdateSalesOrderDto) {
    const salesOrder = await this.findOne(id);

    if (salesOrder.status !== SalesOrderStatus.DRAFT) {
      throw new BadRequestException(
        'Sales order hanya bisa diubah saat status DRAFT',
      );
    }

    if (dto.customerId) {
      const customer = await this.prisma.customer.findUnique({
        where: { id: dto.customerId },
      });
      if (!customer) {
        throw new BadRequestException('Customer tidak ditemukan');
      }
    }

    if (dto.items && dto.items.length > 0) {
      const { calculatedItems, subtotal, totalItemTax } = await this.buildItems(
        dto.items,
      );
      const discount = dto.discount ?? Number(salesOrder.discount);
      const taxRate = dto.tax ?? Number(salesOrder.tax);
      const afterDiscount = Math.max(0, Number(subtotal) - Number(discount));
      const globalTaxAmount = afterDiscount * (Number(taxRate) / 100);
      const grandTotal = afterDiscount + Number(totalItemTax) + globalTaxAmount;

      return this.prisma.$transaction(async (tx) => {
        await tx.salesOrderItem.deleteMany({ where: { salesOrderId: id } });

        return tx.salesOrder.update({
          where: { id },
          data: {
            customerId: dto.customerId,
            salesId: dto.salesId,
            warehouseId: dto.warehouseId,
            channel: dto.channel,
            orderDate: dto.orderDate ? new Date(dto.orderDate) : undefined,
            subtotal,
            discount,
            tax: taxRate,
            grandTotal,
            note: dto.note,
            items: {
              create: calculatedItems,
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
      });
    }

    const discount = dto.discount ?? Number(salesOrder.discount);
    const taxRate = dto.tax ?? Number(salesOrder.tax);
    const afterDiscount = Math.max(0, Number(salesOrder.subtotal) - Number(discount));
    const totalItemTax = salesOrder.items.reduce((s, it) => s + Number(it.taxAmount), 0);
    const globalTaxAmount = afterDiscount * (Number(taxRate) / 100);
    const grandTotal = afterDiscount + totalItemTax + globalTaxAmount;

    return this.prisma.salesOrder.update({
      where: { id },
      data: {
        customerId: dto.customerId,
        salesId: dto.salesId,
        warehouseId: dto.warehouseId,
        channel: dto.channel,
        orderDate: dto.orderDate ? new Date(dto.orderDate) : undefined,
        discount: dto.discount,
        tax: dto.tax,
        grandTotal,
        note: dto.note,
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
        invoices: {
          select: { id: true, invoiceNo: true },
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
        warehouse: true,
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

    const products = await this.prisma.product.findMany({
      where: { id: { in: quotation.items.map((i) => i.productId) } },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    const calculatedItems = await Promise.all(
      quotation.items.map(async (item) => {
        const product = productMap.get(item.productId);
        const unit = item.unit || product?.unit || '';
        const baseQuantity = await resolveBaseQuantity(
          this.prisma,
          item.productId,
          unit,
          item.quantity,
          product?.name,
        );

        return {
          productId: item.productId,
          unit,
          quantity: item.quantity,
          baseQuantity,
          price: item.price,
          discount: item.discount,
          taxRate: item.taxRate,
          taxAmount: item.taxAmount,
          total: item.total,
        };
      }),
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        const salesOrder = await tx.salesOrder.create({
          data: {
            salesOrderNo: await this.generateSalesOrderNo(tx),
            quotationId: quotation.id,
            customerId: quotation.customerId,
            createdById,
            status: SalesOrderStatus.DRAFT,
            subtotal: quotation.subtotal,
            discount: quotation.discount,
            tax: quotation.tax,
            grandTotal: quotation.grandTotal,
            note: `Dibuat dari quotation ${quotation.quotationNo}`,
            items: {
              create: calculatedItems,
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
    } catch (err) {
      // Backstop kalau race lolos dari pengecekan existingSalesOrder di atas
      // (dua klik konversi nyaris bersamaan) — constraint @unique di
      // schema.quotationId yang benar-benar mencegahnya, ini cuma
      // menerjemahkan error mentahnya (P2002) jadi pesan yang jelas.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new BadRequestException(
          'Quotation ini sudah pernah dikonversi menjadi Sales Order',
        );
      }
      throw err;
    }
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

    // Validasi ketersediaan stok saja. Stok BARU dipotong saat invoice
    // terbit (barang dikirim), bukan saat konfirmasi SO.
    for (const item of salesOrder.items) {
      const needed = item.baseQuantity || item.quantity;

      if (item.batchNumber) {
        const batch = await this.prisma.stockBatch.findUnique({
          where: {
            productId_warehouseId_batchNumber: {
              productId: item.productId,
              warehouseId,
              batchNumber: item.batchNumber,
            },
          },
        });

        if (!batch || batch.quantity < needed) {
          throw new BadRequestException(
            `Stok batch ${item.batchNumber} untuk produk ${item.product?.name || item.productId
            } tidak mencukupi. Tersedia: ${batch?.quantity ?? 0}, dibutuhkan: ${needed}`,
          );
        }
      } else {
        const stockBalance = await this.prisma.stockBalance.findUnique({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId,
            },
          },
        });

        if (!stockBalance || stockBalance.quantity < needed) {
          throw new BadRequestException(
            `Stok produk ${item.product?.name || item.productId
            } tidak mencukupi. Stok tersedia: ${stockBalance?.quantity ?? 0
            }, dibutuhkan: ${needed}`,
          );
        }
      }
    }

    return this.prisma.salesOrder.update({
      where: { id },
      data: {
        status: SalesOrderStatus.CONFIRMED,
        warehouseId,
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
