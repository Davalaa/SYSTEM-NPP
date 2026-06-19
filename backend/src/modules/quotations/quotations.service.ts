import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { QuotationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';

@Injectable()
export class QuotationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  private generateQuotationNo() {
    return `QT-${Date.now()}`;
  }

  private calculateTotals(items: any[], discount = 0, tax = 0) {
    const calculatedItems = items.map((item) => {
<<<<<<< HEAD
      const itemDiscount = item.discount || 0;
      const total = item.quantity * item.price - itemDiscount;

      return {
        ...item,
=======
      const itemDiscount = Number(item.discount || 0);
      const quantity = Number(item.quantity || 0);
      const price = Number(item.price || 0);

      const grossTotal = quantity * price;

      // Diskon item dianggap sebagai persen
      // Contoh: discount = 10 berarti diskon 10%
      const total = grossTotal * (1 - itemDiscount / 100);

      return {
        ...item,
        quantity,
        price,
>>>>>>> e6d33d8 (add new files and folders)
        discount: itemDiscount,
        total,
      };
    });

<<<<<<< HEAD
    const subtotal = calculatedItems.reduce((sum, item) => sum + item.total, 0);
    const afterDiscount = subtotal - discount;
    const taxAmount = afterDiscount * (tax / 100);
=======
    const subtotal = calculatedItems.reduce((sum, item) => {
      return sum + item.total;
    }, 0);

    // Discount header/global tetap dianggap nominal
    const afterDiscount = subtotal - Number(discount || 0);

    const taxAmount = afterDiscount * (Number(tax || 0) / 100);
>>>>>>> e6d33d8 (add new files and folders)
    const grandTotal = afterDiscount + taxAmount;

    return {
      calculatedItems,
      subtotal,
      grandTotal,
    };
  }

  async create(dto: CreateQuotationDto) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Item quotation tidak boleh kosong');
    }

    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
    });

    if (!customer) {
      throw new BadRequestException('Customer tidak ditemukan');
    }

    if (dto.salesId) {
      const sales = await this.prisma.user.findUnique({
        where: { id: dto.salesId },
      });

      if (!sales) {
        throw new BadRequestException('Sales/User tidak ditemukan');
      }
    }

    for (const item of dto.items) {
      const product = await this.prisma.product.findUnique({
        where: { id: item.productId },
      });

      if (!product) {
<<<<<<< HEAD
        throw new BadRequestException(`Product tidak ditemukan: ${item.productId}`);
=======
        throw new BadRequestException(
          `Product tidak ditemukan: ${item.productId}`,
        );
>>>>>>> e6d33d8 (add new files and folders)
      }
    }

    const { calculatedItems, subtotal, grandTotal } = this.calculateTotals(
      dto.items,
      dto.discount || 0,
      dto.tax || 0,
    );

    return this.prisma.quotation.create({
      data: {
        quotationNo: this.generateQuotationNo(),
        customerId: dto.customerId,
        salesId: dto.salesId,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
        discount: dto.discount || 0,
        tax: dto.tax || 0,
        subtotal,
        grandTotal,
        note: dto.note,
        status: QuotationStatus.DRAFT,
        items: {
          create: calculatedItems.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            price: item.price,
            discount: item.discount,
            total: item.total,
          })),
        },
      },
      include: {
        customer: true,
        sales: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }

  async findAll() {
    return this.prisma.quotation.findMany({
      include: {
        customer: true,
        sales: true,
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
    const quotation = await this.prisma.quotation.findUnique({
      where: { id },
      include: {
        customer: true,
        sales: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!quotation) {
      throw new NotFoundException('Quotation tidak ditemukan');
    }

    return quotation;
  }

  async update(id: string, dto: UpdateQuotationDto) {
    const quotation = await this.findOne(id);

    if (quotation.status !== QuotationStatus.DRAFT) {
      throw new BadRequestException(
        'Quotation hanya bisa diubah saat status DRAFT',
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

    if (dto.salesId) {
      const sales = await this.prisma.user.findUnique({
        where: { id: dto.salesId },
      });

      if (!sales) {
        throw new BadRequestException('Sales/User tidak ditemukan');
      }
    }

    if (dto.items && dto.items.length > 0) {
      for (const item of dto.items) {
        const product = await this.prisma.product.findUnique({
          where: { id: item.productId },
        });

        if (!product) {
<<<<<<< HEAD
          throw new BadRequestException(`Product tidak ditemukan: ${item.productId}`);
=======
          throw new BadRequestException(
            `Product tidak ditemukan: ${item.productId}`,
          );
>>>>>>> e6d33d8 (add new files and folders)
        }
      }

      const { calculatedItems, subtotal, grandTotal } = this.calculateTotals(
        dto.items,
        dto.discount || 0,
        dto.tax || 0,
      );

      return this.prisma.$transaction(async (tx) => {
        await tx.quotationItem.deleteMany({
          where: { quotationId: id },
        });

        return tx.quotation.update({
          where: { id },
          data: {
            customerId: dto.customerId,
            salesId: dto.salesId,
<<<<<<< HEAD
            validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
=======
            validUntil: dto.validUntil
              ? new Date(dto.validUntil)
              : undefined,
>>>>>>> e6d33d8 (add new files and folders)
            discount: dto.discount || 0,
            tax: dto.tax || 0,
            subtotal,
            grandTotal,
            note: dto.note,
            items: {
              create: calculatedItems.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                price: item.price,
                discount: item.discount,
                total: item.total,
              })),
            },
          },
          include: {
            customer: true,
            sales: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        });
      });
    }

    return this.prisma.quotation.update({
      where: { id },
      data: {
        customerId: dto.customerId,
        salesId: dto.salesId,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
        discount: dto.discount,
        tax: dto.tax,
        note: dto.note,
      },
      include: {
        customer: true,
        sales: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }

  async submitApproval(id: string, requestedById?: string) {
    const quotation = await this.findOne(id);

    if (quotation.status !== QuotationStatus.DRAFT) {
      throw new BadRequestException(
        'Hanya quotation DRAFT yang bisa diajukan approval',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedQuotation = await tx.quotation.update({
        where: { id },
        data: {
          status: QuotationStatus.WAITING_APPROVAL,
        },
      });

      await this.approvalsService.create({
        module: 'QUOTATION',
        referenceId: id,
<<<<<<< HEAD
        requestedById,
=======
        requestedById: requestedById ?? quotation.salesId,
>>>>>>> e6d33d8 (add new files and folders)
        note: `Approval untuk quotation ${quotation.quotationNo}`,
      });

      return updatedQuotation;
    });
  }

  async approve(id: string) {
    const quotation = await this.findOne(id);

    if (quotation.status !== QuotationStatus.WAITING_APPROVAL) {
      throw new BadRequestException(
        'Hanya quotation WAITING_APPROVAL yang bisa disetujui',
      );
    }

    return this.prisma.quotation.update({
      where: { id },
      data: {
        status: QuotationStatus.APPROVED,
      },
      include: {
        customer: true,
        sales: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }

  async reject(id: string) {
    const quotation = await this.findOne(id);

    if (quotation.status !== QuotationStatus.WAITING_APPROVAL) {
      throw new BadRequestException(
        'Hanya quotation WAITING_APPROVAL yang bisa ditolak',
      );
    }

    return this.prisma.quotation.update({
      where: { id },
      data: {
        status: QuotationStatus.REJECTED,
      },
      include: {
        customer: true,
        sales: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }
<<<<<<< HEAD
=======

  async remove(id: string) {
    const quotation = await this.findOne(id);

    if (quotation.status !== QuotationStatus.DRAFT) {
      throw new BadRequestException(
        'Quotation hanya bisa dihapus saat status DRAFT',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.quotationItem.deleteMany({
        where: { quotationId: id },
      });

      return tx.quotation.delete({
        where: { id },
      });
    });
  }
>>>>>>> e6d33d8 (add new files and folders)
}