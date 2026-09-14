import { Controller, ForbiddenException, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuditLogService } from './audit-log.service';

@ApiTags('Audit Log')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly service: AuditLogService) {}

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
  ) {
    // Log ini bisa memuat konteks sensitif (perubahan role, pembatalan
    // transaksi keuangan) — sengaja dibatasi SUPERADMIN saja, bukan lewat
    // matrix permission modul biasa.
    if (user.role !== 'SUPERADMIN') {
      throw new ForbiddenException(
        'Hanya SUPERADMIN yang bisa melihat audit log',
      );
    }
    return this.service.findAll({ entityType, entityId });
  }
}
