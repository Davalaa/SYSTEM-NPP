import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';

@Injectable()
export class VendorsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.vendor.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id },
    });

    if (!vendor) {
      throw new NotFoundException('Vendor tidak ditemukan');
    }

    return vendor;
  }

  async create(dto: CreateVendorDto) {
    const existingVendor = await this.prisma.vendor.findUnique({
      where: {
        code: dto.code,
      },
    });

    if (existingVendor) {
      throw new ConflictException('Kode vendor sudah digunakan');
    }

    return this.prisma.vendor.create({
      data: {
        code: dto.code,
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
        city: dto.city,
        province: dto.province,
        rating: dto.rating,
      },
    });
  }

  async update(id: string, dto: UpdateVendorDto) {
    await this.findOne(id);

    if (dto.code) {
      const existingVendor = await this.prisma.vendor.findUnique({
        where: {
          code: dto.code,
        },
      });

      if (existingVendor && existingVendor.id !== id) {
        throw new ConflictException('Kode vendor sudah digunakan');
      }
    }

    return this.prisma.vendor.update({
      where: { id },
      data: {
        code: dto.code,
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
        city: dto.city,
        province: dto.province,
        rating: dto.rating,
      },
    });
  }

  async remove(id: string) {
    const vendor = await this.findOne(id);

    const activePoCount = await this.prisma.purchaseOrder.count({
      where: {
        vendorId: id,
        status: { in: ['DRAFT', 'ORDERED'] },
      },
    });

    if (activePoCount > 0) {
      throw new BadRequestException(
        `Vendor tidak bisa dihapus karena masih memiliki ${activePoCount} purchase order yang masih aktif`,
      );
    }

    return this.prisma.vendor.delete({
      where: { id },
    });
  }
}
