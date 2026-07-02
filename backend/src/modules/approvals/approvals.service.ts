import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalAction, ApprovalStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  private toStringId(value: string | number): string {
    return String(value);
  }

  private toOptionalStringId(value?: string | number | null): string | null {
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
        ? (userMap.get(approval.requestedById) ?? null)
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

  async findOne(id: string) {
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
    referenceId: string;
    requestedById?: string;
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

  async approve(id: string, approverId?: string, note?: string) {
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

  async reject(id: string, approverId?: string, note?: string) {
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

  /**
   * Cari ApprovalRequest PENDING terkait sebuah module + referenceId.
   * Dipakai oleh QuotationsService/PurchaseRequestsService saat user approve
   * atau reject langsung dari modul asalnya (bukan dari halaman Approvals).
   *
   * Pakai findFirst + orderBy createdAt desc, BUKAN findUnique, karena
   * kombinasi (module, referenceId) tidak punya constraint @@unique di
   * schema -- secara teori bisa ada lebih dari satu row (misal kasus
   * re-submit setelah reject di masa depan). Yang diambil selalu yang
   * PENDING paling baru.
   *
   * Parameter `tx` opsional: kalau dipanggil dari dalam $transaction milik
   * service lain, pass tx itu supaya operasinya ikut dalam transaksi yang
   * sama. Kalau tidak dipass, pakai this.prisma biasa.
   */
  async findPendingByReference(
    module: string,
    referenceId: string,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;

    return client.approvalRequest.findFirst({
      where: {
        module,
        referenceId: this.toStringId(referenceId),
        status: ApprovalStatus.PENDING,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Tandai sebuah ApprovalRequest sebagai APPROVED/REJECTED + catat log,
   * dijalankan di dalam transaksi milik caller (lihat findPendingByReference).
   * Tidak melakukan validasi status PENDING ulang -- itu tanggung jawab
   * caller, karena caller juga yang menentukan strategi kalau approval
   * tidak ditemukan (lihat QuotationsService.approve sebagai contoh).
   */
  async markResolvedByReference(
    approvalId: string,
    action: ApprovalAction,
    approverId: string | undefined,
    note: string | undefined,
    tx: Prisma.TransactionClient,
  ) {
    const status =
      action === ApprovalAction.APPROVE
        ? ApprovalStatus.APPROVED
        : ApprovalStatus.REJECTED;

    await tx.approvalRequest.update({
      where: { id: approvalId },
      data: { status },
    });

    await tx.approvalLog.create({
      data: {
        approvalRequestId: approvalId,
        approverId: this.toOptionalStringId(approverId),
        action,
        note: note ?? null,
      },
    });
  }
}
