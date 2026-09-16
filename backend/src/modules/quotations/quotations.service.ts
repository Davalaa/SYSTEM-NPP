import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalAction, QuotationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { generateDocNo } from '../../common/doc-number.helper';

@Injectable()
export class QuotationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  // Format: {seq}/SPH/{MMYY} — contoh: 0023/SPH/0726
  // SPH = Surat Penawaran Harga
  private async generateQuotationNo(prismaClient: any, date?: Date) {
    return generateDocNo({
      prisma: prismaClient,
      docCode: 'SPH',
      fieldName: 'quotationNo',
      tableName: 'quotations',
      date: date ?? new Date(),
    });
  }

  private calculateTotals(items: any[], discount = 0, tax = 0) {
    const calculatedItems = items.map((item) => {
      const itemDiscountPct = item.discount || 0;
      const lineTotal =
        item.quantity * item.price * (1 - itemDiscountPct / 100);
      const itemTaxRate = item.taxRate || 0;
      const itemTaxAmount = lineTotal * (itemTaxRate / 100);

      return {
        ...item,
        discount: itemDiscountPct,
        taxRate: itemTaxRate,
        taxAmount: itemTaxAmount,
        total: lineTotal,
      };
    });

    // Item Linen ikut dijumlah ke Subtotal/Grand Total juga (sama seperti item Obat).
    const subtotal = calculatedItems.reduce((sum, item) => sum + item.total, 0);
    const totalItemTax = calculatedItems.reduce(
      (sum, item) => sum + item.taxAmount,
      0,
    );
    const afterDiscount = subtotal - discount;
    const globalTaxAmount = afterDiscount * (tax / 100);
    const grandTotal = afterDiscount + totalItemTax + globalTaxAmount;

    return {
      calculatedItems,
      subtotal,
      grandTotal,
    };
  }

  async create(dto: CreateQuotationDto, createdById: string) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Item quotation tidak boleh kosong');
    }

    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
    });

    if (!customer) {
      throw new BadRequestException('Customer tidak ditemukan');
    }

    for (const item of dto.items) {
      const product = await this.prisma.product.findUnique({
        where: { id: item.productId },
      });

      if (!product) {
        throw new BadRequestException(
          `Product tidak ditemukan: ${item.productId}`,
        );
      }
    }

    const { calculatedItems, subtotal, grandTotal } = this.calculateTotals(
      dto.items,
      dto.discount || 0,
      dto.tax || 0,
    );

    return this.prisma.$transaction(async (tx) => {
      return tx.quotation.create({
        data: {
          quotationNo: await this.generateQuotationNo(
            tx,
            dto.quotationDate ? new Date(dto.quotationDate) : new Date(),
          ),
          customerId: dto.customerId,
          recipientName: dto.recipientName,
          subject: dto.subject,
          quotationDate: dto.quotationDate
            ? new Date(dto.quotationDate)
            : undefined,
          validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
          discount: dto.discount || 0,
          tax: dto.tax || 0,
          subtotal,
          grandTotal,
          note: dto.note,
          introText: dto.introText,
          offerConditions: dto.offerConditions,
          status: QuotationStatus.DRAFT,
          createdById,
          items: {
            create: calculatedItems.map((item) => ({
              productId: item.productId,
              unit: item.unit ?? '',
              quantity: item.quantity,
              price: item.price,
              discount: item.discount,
              taxRate: item.taxRate ?? 0,
              taxAmount: item.taxAmount ?? 0,
              total: item.total,
            })),
          },
        },
        include: {
          customer: true,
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

  async findAll() {
    return this.prisma.quotation.findMany({
      include: {
        customer: true,
        createdBy: true,
        approvedBy: true,
        items: {
          include: {
            product: { include: { category: true } },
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
        createdBy: true,
        approvedBy: true,
        items: {
          include: {
            product: { include: { category: true } },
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

    if (dto.items && dto.items.length > 0) {
      for (const item of dto.items) {
        const product = await this.prisma.product.findUnique({
          where: { id: item.productId },
        });

        if (!product) {
          throw new BadRequestException(
            `Product tidak ditemukan: ${item.productId}`,
          );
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
            recipientName: dto.recipientName,
            subject: dto.subject,
            quotationDate: dto.quotationDate
              ? new Date(dto.quotationDate)
              : undefined,
            validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
            discount: dto.discount || 0,
            tax: dto.tax || 0,
            subtotal,
            grandTotal,
            note: dto.note,
            introText: dto.introText,
            offerConditions: dto.offerConditions,
            items: {
              create: calculatedItems.map((item) => ({
                productId: item.productId,
                unit: item.unit ?? '',
                quantity: item.quantity,
                price: item.price,
                discount: item.discount,
                taxRate: item.taxRate ?? 0,
                taxAmount: item.taxAmount ?? 0,
                total: item.total,
              })),
            },
          },
          include: {
            customer: true,
            createdBy: true,
            approvedBy: true,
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
        recipientName: dto.recipientName,
        subject: dto.subject,
        quotationDate: dto.quotationDate
          ? new Date(dto.quotationDate)
          : undefined,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
        discount: dto.discount,
        tax: dto.tax,
        note: dto.note,
        introText: dto.introText,
        offerConditions: dto.offerConditions,
      },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }

  async submitApproval(id: string, requestedById: string) {
    // requestedById sekarang selalu dari @CurrentUser() di controller (user
    // yang login sudah pasti valid lewat JWT), jadi gak perlu lagi cek
    // existensinya manual ke tabel user di sini.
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
        requestedById,
        note: `Approval untuk quotation ${quotation.quotationNo}`,
      });

      return updatedQuotation;
    });
  }

  async approve(id: string, approvedById: string) {
    const quotation = await this.findOne(id);

    // Cegah self-approval: yang bikin quotation gak boleh nyetujuin punya
    // sendiri — approval mesti dari orang lain.
    if (quotation.createdById === approvedById) {
      throw new ForbiddenException(
        'Tidak bisa menyetujui quotation yang dibuat sendiri',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Kunci baris quotation ini dulu (FOR UPDATE), baru validasi ULANG
      // statusnya di dalam transaksi — supaya approve+reject yang ditembak
      // bersamaan gak dua-duanya lolos (request kedua nunggu, lalu ketolak
      // karena status udah berubah).
      await tx.$queryRaw`SELECT id FROM quotations WHERE id = ${id} FOR UPDATE`;

      const current = await tx.quotation.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Quotation tidak ditemukan');
      if (current.status !== QuotationStatus.WAITING_APPROVAL) {
        throw new BadRequestException(
          'Hanya quotation WAITING_APPROVAL yang bisa disetujui',
        );
      }

      const updatedQuotation = await tx.quotation.update({
        where: { id },
        data: {
          status: QuotationStatus.APPROVED,
          approvedById,
          approvedAt: new Date(),
        },
        include: {
          customer: true,
          createdBy: true,
          approvedBy: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      // Sinkronkan ke ApprovalRequest terkait. Opsi 1 (soft-fail): kalau
      // tidak ditemukan approval PENDING yang cocok (misal data lama,
      // atau quotation di-approve tanpa pernah lewat submitApproval),
      // approve quotation TETAP DILANJUTKAN -- status Quotation adalah
      // source of truth utama, ApprovalRequest cuma jejak pendukung.
      // console.error dipakai (bukan warn) supaya lebih kelihatan kalau
      // ada log monitoring, karena ini sinyal ada data yang tidak
      // konsisten dan idealnya diinvestigasi.
      const approval = await this.approvalsService.findPendingByReference(
        'QUOTATION',
        id,
        tx,
      );

      if (approval) {
        await this.approvalsService.markResolvedByReference(
          approval.id,
          ApprovalAction.APPROVE,
          approvedById,
          undefined,
          tx,
        );
      } else {
        console.error(
          `[QuotationsService.approve] Tidak ditemukan ApprovalRequest PENDING untuk quotation ${id} (${quotation.quotationNo}). Quotation tetap di-approve, tapi histori approval tidak tercatat.`,
        );
      }

      return updatedQuotation;
    });
  }

  async reject(id: string, rejectedById: string) {
    const quotation = await this.findOne(id);

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM quotations WHERE id = ${id} FOR UPDATE`;

      const current = await tx.quotation.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Quotation tidak ditemukan');
      if (current.status !== QuotationStatus.WAITING_APPROVAL) {
        throw new BadRequestException(
          'Hanya quotation WAITING_APPROVAL yang bisa ditolak',
        );
      }

      const updatedQuotation = await tx.quotation.update({
        where: { id },
        data: {
          status: QuotationStatus.REJECTED,
        },
        include: {
          customer: true,
          createdBy: true,
          approvedBy: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      const approval = await this.approvalsService.findPendingByReference(
        'QUOTATION',
        id,
        tx,
      );

      if (approval) {
        await this.approvalsService.markResolvedByReference(
          approval.id,
          ApprovalAction.REJECT,
          rejectedById,
          undefined,
          tx,
        );
      } else {
        console.error(
          `[QuotationsService.reject] Tidak ditemukan ApprovalRequest PENDING untuk quotation ${id} (${quotation.quotationNo}). Quotation tetap di-reject, tapi histori approval tidak tercatat.`,
        );
      }

      return updatedQuotation;
    });
  }
}
