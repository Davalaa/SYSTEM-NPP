import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AuditLogService } from '../audit-log/audit-log.service';

const userSafeSelect = {
  id: true,
  name: true,
  email: true,
  status: true,
  roleId: true,
  role: true,
  lastLoginAt: true,
  lastActiveAt: true,
  createdAt: true,
  updatedAt: true,
};

// User dianggap "sedang online" kalau ada aktivitas dalam 5 menit terakhir.
const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
  ) { }

  async findAll() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: userSafeSelect,
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userSafeSelect,
    });

    if (!user) {
      throw new NotFoundException('User tidak ditemukan');
    }

    return user;
  }

  async create(
    dto: CreateUserDto,
    actingUser: { id: string; name: string; role: string },
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('Email sudah digunakan');
    }

    const role = await this.prisma.role.findUnique({
      where: { id: dto.roleId },
    });

    if (!role) {
      throw new NotFoundException('Role tidak ditemukan');
    }

    // Cegah privilege escalation: cuma SUPERADMIN yang boleh memberikan
    // role SUPERADMIN ke user (baru maupun lama) — role lain tetap boleh
    // dikelola siapa pun yang punya akses modul "users".
    if (role.name === 'SUPERADMIN' && actingUser.role !== 'SUPERADMIN') {
      throw new ForbiddenException(
        'Hanya SUPERADMIN yang bisa memberikan role SUPERADMIN',
      );
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const created = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: hashedPassword,
        roleId: dto.roleId,
        status: dto.status,
      },
      select: userSafeSelect,
    });

    await this.auditLog.log({
      entityType: 'USER',
      entityId: created.id,
      action: 'CREATE',
      userId: actingUser.id,
      userName: actingUser.name,
      summary: `Membuat user "${created.name}" (${created.email}) dengan role ${role.name}`,
    });

    return created;
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actingUser: { id: string; name: string; role: string },
  ) {
    const before = await this.findOne(id);

    if (dto.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });

      if (existing && existing.id !== id) {
        throw new ConflictException('Email sudah digunakan');
      }
    }

    let newRoleName: string | undefined;
    if (dto.roleId) {
      const role = await this.prisma.role.findUnique({
        where: { id: dto.roleId },
      });

      if (!role) {
        throw new NotFoundException('Role tidak ditemukan');
      }
      newRoleName = role.name;

      // Sama seperti create(): cegah user non-SUPERADMIN naikin (siapa pun,
      // termasuk dirinya sendiri) jadi SUPERADMIN lewat endpoint ini.
      if (role.name === 'SUPERADMIN' && actingUser.role !== 'SUPERADMIN') {
        throw new ForbiddenException(
          'Hanya SUPERADMIN yang bisa memberikan role SUPERADMIN',
        );
      }
    }

    const hashedPassword = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : undefined;

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name,
        email: dto.email,
        password: hashedPassword,
        roleId: dto.roleId,
        status: dto.status,
      },
      select: userSafeSelect,
    });

    // Log terpisah per jenis perubahan sensitif, biar gampang dibaca —
    // bukan satu baris "user diupdate" yang gak jelas apa yang berubah.
    if (newRoleName && newRoleName !== before.role.name) {
      await this.auditLog.log({
        entityType: 'USER',
        entityId: id,
        action: 'ROLE_CHANGE',
        userId: actingUser.id,
        userName: actingUser.name,
        summary: `Mengubah role user "${before.name}" dari ${before.role.name} ke ${newRoleName}`,
        metadata: { before: before.role.name, after: newRoleName },
      });
    }
    if (dto.status && dto.status !== before.status) {
      await this.auditLog.log({
        entityType: 'USER',
        entityId: id,
        action: 'STATUS_CHANGE',
        userId: actingUser.id,
        userName: actingUser.name,
        summary: `Mengubah status user "${before.name}" dari ${before.status} ke ${dto.status}`,
        metadata: { before: before.status, after: dto.status },
      });
    }
    if (dto.password) {
      await this.auditLog.log({
        entityType: 'USER',
        entityId: id,
        action: 'PASSWORD_CHANGE',
        userId: actingUser.id,
        userName: actingUser.name,
        summary: `Mengganti password user "${before.name}"`,
      });
    }

    return updated;
  }
  async updateStatus(
    id: string,
    status: UserStatus,
    actingUser: { id: string; name: string },
  ) {
    const before = await this.findOne(id);
    const updated = await this.prisma.user.update({
      where: { id },
      data: { status },
      select: userSafeSelect,
    });

    if (status !== before.status) {
      await this.auditLog.log({
        entityType: 'USER',
        entityId: id,
        action: 'STATUS_CHANGE',
        userId: actingUser.id,
        userName: actingUser.name,
        summary: `Mengubah status user "${before.name}" dari ${before.status} ke ${status}`,
        metadata: { before: before.status, after: status },
      });
    }

    return updated;
  }
  async remove(id: string, actingUser: { id: string; name: string }) {
    const before = await this.findOne(id);

    const updated = await this.prisma.user.update({
      where: { id },
      data: { status: 'INACTIVE' },
      select: userSafeSelect,
    });

    await this.auditLog.log({
      entityType: 'USER',
      entityId: id,
      action: 'DEACTIVATE',
      userId: actingUser.id,
      userName: actingUser.name,
      summary: `Menonaktifkan user "${before.name}" (${before.email})`,
    });

    return updated;
  }

  async findAllRoles() {
    return this.prisma.role.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async updateRolePermissions(
    roleId: string,
    permissions: Record<string, boolean>,
  ) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException('Role tidak ditemukan');
    }

    return this.prisma.role.update({
      where: { id: roleId },
      data: { permissions },
    });
  }

  async findOnline() {
    const threshold = new Date(Date.now() - ONLINE_THRESHOLD_MS);
    return this.prisma.user.findMany({
      where: { lastActiveAt: { gte: threshold } },
      orderBy: { lastActiveAt: 'desc' },
      select: userSafeSelect,
    });
  }
}
