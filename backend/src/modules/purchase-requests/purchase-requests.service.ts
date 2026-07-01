import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalAction, PurchaseRequestStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { CreatePurchaseRequestDto } from './dto/create-purchase-request.dto';
import { UpdatePurchaseRequestDto } from './dto/update-purchase-request.dto';

@Injectable()
export class PurchaseRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  private generateRequestNo() {
    return `PR-${Date.now()}`;
  }

  async create(dto: CreatePurchaseRequestDto) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Item purchase request tidak boleh kosong');
    }

    if (dto.requestedById) {
      const user = await this.prisma.user.findUnique({
        where: { id: dto.requestedById },
      });

      if (!user) {
        throw new BadRequestException('User/requester tidak ditemukan');
      }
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

    return this.prisma.purchaseRequest.create({
      data: {
        requestNo: this.generateRequestNo(),
        requestedById: dto.requestedById,
        note: dto.note,
        status: PurchaseRequestStatus.DRAFT,
        items: {
          create: dto.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            note: item.note,
          })),
        },
      },
      include: {
        requestedBy: true,
        approvedBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }

  
  async findAll() {
    return this.prisma.purchaseRequest.findMany({
      include: {
        requestedBy: true,
        approvedBy: true,
        items: {
          include: {
            product: true,
            
          },
        },
        purchaseOrders: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const purchaseRequest = await this.prisma.purchaseRequest.findUnique({
      where: { id },
      include: {
        requestedBy: true,
        approvedBy: true,
        items: {
          include: {
            product: true,
          },
        },
        purchaseOrders: true,
      },
    });

    if (!purchaseRequest) {
      throw new NotFoundException('Purchase Request tidak ditemukan');
    }

    return purchaseRequest;
  }

  async update(id: string, dto: UpdatePurchaseRequestDto) {
    const purchaseRequest = await this.findOne(id);

    if (purchaseRequest.status !== PurchaseRequestStatus.DRAFT) {
      throw new BadRequestException(
        'Purchase Request hanya bisa diubah saat status DRAFT',
      );
    }

    if (dto.requestedById) {
      const user = await this.prisma.user.findUnique({
        where: { id: dto.requestedById },
      });

      if (!user) {
        throw new BadRequestException('User/requester tidak ditemukan');
      }
    }

    if (dto.items && dto.items.length > 0) {
      const items = dto.items;

      for (const item of items) {
        const product = await this.prisma.product.findUnique({
          where: { id: item.productId },
        });

        if (!product) {
          throw new BadRequestException(
            `Product tidak ditemukan: ${item.productId}`,
          );
        }
      }

      return this.prisma.$transaction(async (tx) => {
        await tx.purchaseRequestItem.deleteMany({
          where: { purchaseRequestId: id },
        });

        return tx.purchaseRequest.update({
          where: { id },
          data: {
            requestedById: dto.requestedById,
            note: dto.note,
            items: {
              create: items.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                note: item.note,
              })),
            },
          },
          include: {
            requestedBy: true,
            approvedBy: true,
            items: {
              include: {
                product: true,
              },
            },
            purchaseOrders: true,
          },
        });
      });
    }

    return this.prisma.purchaseRequest.update({
      where: { id },
      data: {
        requestedById: dto.requestedById,
        note: dto.note,
      },
      include: {
        requestedBy: true,
        approvedBy: true,
        items: {
          include: {
            product: true,
          },
        },
        purchaseOrders: true,
      },
    });
  }

  async submitApproval(id: string, requestedById: string) {
    if (!requestedById) {
      throw new BadRequestException('Diminta Oleh (requestedById) wajib diisi');
    }

    const purchaseRequest = await this.findOne(id);

    if (purchaseRequest.status !== PurchaseRequestStatus.DRAFT) {
      throw new BadRequestException(
        'Hanya Purchase Request DRAFT yang bisa diajukan approval',
      );
    }

    const requester = await this.prisma.user.findUnique({
      where: { id: requestedById },
    });

    if (!requester) {
      throw new BadRequestException('User/requester tidak ditemukan');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedPurchaseRequest = await tx.purchaseRequest.update({
        where: { id },
        data: {
          status: PurchaseRequestStatus.WAITING_APPROVAL,
        },
        include: {
          requestedBy: true,
          approvedBy: true,
          items: {
            include: {
              product: true,
            },
          },
          purchaseOrders: true,
        },
      });

      await this.approvalsService.create({
        module: 'PURCHASE_REQUEST',
        referenceId: id,
        requestedById,
        note: `Approval untuk purchase request ${purchaseRequest.requestNo}`,
      });

      return updatedPurchaseRequest;
    });
  }

  async approve(id: string, approvedById: string) {
    const purchaseRequest = await this.findOne(id);

    if (purchaseRequest.status !== PurchaseRequestStatus.WAITING_APPROVAL) {
      throw new BadRequestException(
        'Hanya Purchase Request WAITING_APPROVAL yang bisa disetujui',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedPurchaseRequest = await tx.purchaseRequest.update({
        where: { id },
        data: {
          status: PurchaseRequestStatus.APPROVED,
          approvedById,
          approvedAt: new Date(),
        },
        include: {
          requestedBy: true,
          approvedBy: true,
          items: {
            include: {
              product: true,
            },
          },
          purchaseOrders: true,
        },
      });

      // Sinkronkan ke ApprovalRequest terkait, Opsi 1 (soft-fail): kalau
      // tidak ditemukan, approve PR tetap dilanjutkan. Lihat penjelasan
      // lengkap di QuotationsService.approve -- treatment-nya sama.
      const approval = await this.approvalsService.findPendingByReference(
        'PURCHASE_REQUEST',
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
          `[PurchaseRequestsService.approve] Tidak ditemukan ApprovalRequest PENDING untuk PR ${id} (${purchaseRequest.requestNo}). PR tetap di-approve, tapi histori approval tidak tercatat.`,
        );
      }

      return updatedPurchaseRequest;
    });
  }

  async reject(id: string) {
    const purchaseRequest = await this.findOne(id);

    if (purchaseRequest.status !== PurchaseRequestStatus.WAITING_APPROVAL) {
      throw new BadRequestException(
        'Hanya Purchase Request WAITING_APPROVAL yang bisa ditolak',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedPurchaseRequest = await tx.purchaseRequest.update({
        where: { id },
        data: {
          status: PurchaseRequestStatus.REJECTED,
        },
        include: {
          requestedBy: true,
          approvedBy: true,
          items: {
            include: {
              product: true,
            },
          },
          purchaseOrders: true,
        },
      });

      const approval = await this.approvalsService.findPendingByReference(
        'PURCHASE_REQUEST',
        id,
        tx,
      );

      if (approval) {
        await this.approvalsService.markResolvedByReference(
          approval.id,
          ApprovalAction.REJECT,
          undefined,
          undefined,
          tx,
        );
      } else {
        console.error(
          `[PurchaseRequestsService.reject] Tidak ditemukan ApprovalRequest PENDING untuk PR ${id} (${purchaseRequest.requestNo}). PR tetap di-reject, tapi histori approval tidak tercatat.`,
        );
      }

      return updatedPurchaseRequest;
    });
  }

  async cancel(id: string) {
    const purchaseRequest = await this.findOne(id);

    if (
      purchaseRequest.status === PurchaseRequestStatus.CONVERTED ||
      purchaseRequest.status === PurchaseRequestStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Purchase Request ini tidak bisa dibatalkan',
      );
    }

    return this.prisma.purchaseRequest.update({
      where: { id },
      data: {
        status: PurchaseRequestStatus.CANCELLED,
      },
      include: {
        requestedBy: true,
        approvedBy: true,
        items: {
          include: {
            product: true,
            
          },
        },
        purchaseOrders: true,
      },
    });
  }
}