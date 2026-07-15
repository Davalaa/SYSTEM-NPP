import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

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
  constructor(private readonly prisma: PrismaService) { }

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

  async create(dto: CreateUserDto) {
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

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: hashedPassword,
        roleId: dto.roleId,
        status: dto.status,
      },
      select: userSafeSelect,
    });
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);

    if (dto.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });

      if (existing && existing.id !== id) {
        throw new ConflictException('Email sudah digunakan');
      }
    }

    if (dto.roleId) {
      const role = await this.prisma.role.findUnique({
        where: { id: dto.roleId },
      });

      if (!role) {
        throw new NotFoundException('Role tidak ditemukan');
      }
    }

    const hashedPassword = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : undefined;

    return this.prisma.user.update({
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
  }
  async updateStatus(id: string, status: UserStatus) {
    // Pastikan user ada terlebih dahulu
    await this.findOne(id);
    return this.prisma.user.update({
      where: { id },
      data: { status },
      select: userSafeSelect,
    });
  }
  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.user.update({
      where: { id },
      data: { status: 'INACTIVE' },
      select: userSafeSelect,
    });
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
