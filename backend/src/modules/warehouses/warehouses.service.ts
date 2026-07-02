import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.warehouse.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id },
    });

    if (!warehouse) {
      throw new NotFoundException('Gudang tidak ditemukan');
    }

    return warehouse;
  }

  async create(dto: CreateWarehouseDto) {
    const existingWarehouse = await this.prisma.warehouse.findUnique({
      where: {
        code: dto.code,
      },
    });

    if (existingWarehouse) {
      throw new ConflictException('Kode gudang sudah digunakan');
    }

    return this.prisma.warehouse.create({
      data: {
        code: dto.code,
        name: dto.name,
        address: dto.address,
      },
    });
  }

  async update(id: string, dto: UpdateWarehouseDto) {
    await this.findOne(id);

    if (dto.code) {
      const existingWarehouse = await this.prisma.warehouse.findUnique({
        where: {
          code: dto.code,
        },
      });

      if (existingWarehouse && existingWarehouse.id !== id) {
        throw new ConflictException('Kode gudang sudah digunakan');
      }
    }

    return this.prisma.warehouse.update({
      where: { id },
      data: {
        code: dto.code,
        name: dto.name,
        address: dto.address,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.warehouse.delete({
      where: { id },
    });
  }
}
