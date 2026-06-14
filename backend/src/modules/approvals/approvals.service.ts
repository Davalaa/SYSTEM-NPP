import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalAction, ApprovalStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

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

  async findOne(id: string) {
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
    referenceId: string;
    requestedById?: string;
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

  async approve(id: string, approverId?: string, note?: string) {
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

  async reject(id: string, approverId?: string, note?: string) {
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