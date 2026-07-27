import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { BadRequestException } from '@nestjs/common/exceptions';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.customer.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
    });

    if (!customer) {
      throw new NotFoundException('Customer tidak ditemukan');
    }

    return customer;
  }

  async create(dto: CreateCustomerDto) {
    const existingCustomer = await this.prisma.customer.findUnique({
      where: {
        code: dto.code,
      },
    });

    if (existingCustomer) {
      throw new ConflictException('Kode customer sudah digunakan');
    }

    return this.prisma.customer.create({
      data: {
        code: dto.code,
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
        city: dto.city,
        province: dto.province,
        creditLimit: dto.creditLimit,
      },
    });
  }

  async update(id: string, dto: UpdateCustomerDto) {
    await this.findOne(id);

    if (dto.code) {
      const existingCustomer = await this.prisma.customer.findUnique({
        where: {
          code: dto.code,
        },
      });

      if (existingCustomer && existingCustomer.id !== id) {
        throw new ConflictException('Kode customer sudah digunakan');
      }
    }

    return this.prisma.customer.update({
      where: { id },
      data: {
        code: dto.code,
        name: dto.name,
        phone: dto.phone,
        email: dto.email,
        address: dto.address,
        city: dto.city,
        province: dto.province,
        creditLimit: dto.creditLimit,
      },
    });
  }

  async remove(id: string) {
    const customer = await this.findOne(id);

    const unpaidInvoiceCount = await this.prisma.invoice.count({
      where: {
        customerId: id,
        status: 'UNPAID',
      },
    });

    if (unpaidInvoiceCount > 0) {
      throw new BadRequestException(
        `Customer tidak bisa dihapus karena masih memiliki ${unpaidInvoiceCount} invoice yang belum lunas`,
      );
    }

    return this.prisma.customer.delete({
      where: { id },
    });
  }
}
