import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ApprovalAction, ApprovalStatus } from '@prisma/client';

@Injectable()
export class ApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.approvalRequest.findMany({
      include: {
        logs: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: number) {
    const approval = await this.prisma.approvalRequest.findUnique({
      where: { id },
      include: {
        logs: true,
      },
    });

    if (!approval) {
      throw new NotFoundException('Approval request tidak ditemukan');
    }

    return approval;
  }

  async create(data: {
    module: string;
    referenceId: number;
    requestedById?: number;
    note?: string;
  }) {
    return this.prisma.approvalRequest.create({
      data: {
        module: data.module,
        referenceId: data.referenceId,
        requestedById: data.requestedById,
        note: data.note,
        status: ApprovalStatus.PENDING,
      },
    });
  }

  async approve(id: number, approverId?: number, note?: string) {
    const approval = await this.findOne(id);

    if (approval.status !== ApprovalStatus.PENDING) {
      throw new BadRequestException('Approval ini sudah diproses');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedApproval = await tx.approvalRequest.update({
        where: { id },
        data: {
          status: ApprovalStatus.APPROVED,
        },
      });

      await tx.approvalLog.create({
        data: {
          approvalRequestId: id,
          approverId,
          action: ApprovalAction.APPROVE,
          note,
        },
      });

      return updatedApproval;
    });
  }

  async reject(id: number, approverId?: number, note?: string) {
    const approval = await this.findOne(id);

    if (approval.status !== ApprovalStatus.PENDING) {
      throw new BadRequestException('Approval ini sudah diproses');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedApproval = await tx.approvalRequest.update({
        where: { id },
        data: {
          status: ApprovalStatus.REJECTED,
        },
      });

      await tx.approvalLog.create({
        data: {
          approvalRequestId: id,
          approverId,
          action: ApprovalAction.REJECT,
          note,
        },
      });

      return updatedApproval;
    });
  }
}