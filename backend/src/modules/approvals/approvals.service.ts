import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalAction, ApprovalStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  private toStringId(value: string | number): string {
    return String(value);
  }

  private toOptionalStringId(
    value?: string | number | null,
  ): string | null {
    if (value === undefined || value === null || value === '') {
      return null;
    }

    return String(value);
  }

  private async attachRequestedByMany<
    T extends { requestedById: string | null },
  >(approvals: T[]) {
    const requestedByIds = [
      ...new Set(
        approvals
          .map((approval) => approval.requestedById)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    const users =
      requestedByIds.length > 0
        ? await this.prisma.user.findMany({
            where: {
              id: {
                in: requestedByIds,
              },
            },
            select: {
              id: true,
              name: true,
              email: true,
            },
          })
        : [];

    const userMap = new Map(users.map((user) => [user.id, user]));

    return approvals.map((approval) => ({
      ...approval,
      requestedBy: approval.requestedById
        ? userMap.get(approval.requestedById) ?? null
        : null,
    }));
  }

  async findAll() {
    const approvals = await this.prisma.approvalRequest.findMany({
      include: {
        logs: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return this.attachRequestedByMany(approvals);
  }

<<<<<<< HEAD
  async findOne(id: string) {
=======
  async findOne(id: string | number) {
>>>>>>> e6d33d8 (add new files and folders)
    const approval = await this.prisma.approvalRequest.findUnique({
      where: {
        id: this.toStringId(id),
      },
      include: {
        logs: true,
      },
    });

    if (!approval) {
      throw new NotFoundException('Approval request tidak ditemukan');
    }

    const [approvalWithRequester] = await this.attachRequestedByMany([
      approval,
    ]);

    return approvalWithRequester;
  }

  async create(data: {
    module: string;
<<<<<<< HEAD
    referenceId: string;
    requestedById?: string;
=======
    referenceId: string | number;
    requestedById?: string | number | null;
>>>>>>> e6d33d8 (add new files and folders)
    note?: string;
  }) {
    return this.prisma.approvalRequest.create({
      data: {
        module: data.module,
        referenceId: this.toStringId(data.referenceId),
        requestedById: this.toOptionalStringId(data.requestedById),
        note: data.note ?? null,
        status: ApprovalStatus.PENDING,
      },
    });
  }

<<<<<<< HEAD
  async approve(id: string, approverId?: string, note?: string) {
=======
  async approve(
    id: string | number,
    approverId?: string | number | null,
    note?: string,
  ) {
>>>>>>> e6d33d8 (add new files and folders)
    const approval = await this.findOne(id);

    if (approval.status !== ApprovalStatus.PENDING) {
      throw new BadRequestException('Approval ini sudah diproses');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedApproval = await tx.approvalRequest.update({
        where: {
          id: approval.id,
        },
        data: {
          status: ApprovalStatus.APPROVED,
        },
      });

      await tx.approvalLog.create({
        data: {
          approvalRequestId: approval.id,
          approverId: this.toOptionalStringId(approverId),
          action: ApprovalAction.APPROVE,
          note: note ?? null,
        },
      });

      return updatedApproval;
    });
  }

<<<<<<< HEAD
  async reject(id: string, approverId?: string, note?: string) {
=======
  async reject(
    id: string | number,
    approverId?: string | number | null,
    note?: string,
  ) {
>>>>>>> e6d33d8 (add new files and folders)
    const approval = await this.findOne(id);

    if (approval.status !== ApprovalStatus.PENDING) {
      throw new BadRequestException('Approval ini sudah diproses');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedApproval = await tx.approvalRequest.update({
        where: {
          id: approval.id,
        },
        data: {
          status: ApprovalStatus.REJECTED,
        },
      });

      await tx.approvalLog.create({
        data: {
          approvalRequestId: approval.id,
          approverId: this.toOptionalStringId(approverId),
          action: ApprovalAction.REJECT,
          note: note ?? null,
        },
      });

      return updatedApproval;
    });
  }
}