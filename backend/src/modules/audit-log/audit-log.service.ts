import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

interface LogParams {
  entityType: string;
  entityId: string;
  action: string;
  userId?: string | null;
  userName?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  tx?: Prisma.TransactionClient;
}

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: LogParams) {
    const client = params.tx ?? this.prisma;
    await client.auditLog.create({
      data: {
        entityType: params.entityType,
        entityId: params.entityId,
        action: params.action,
        userId: params.userId ?? null,
        userName: params.userName ?? null,
        summary: params.summary,
        metadata: params.metadata as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async findAll(filters: { entityType?: string; entityId?: string }) {
    return this.prisma.auditLog.findMany({
      where: {
        entityType: filters.entityType,
        entityId: filters.entityId,
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }
}
