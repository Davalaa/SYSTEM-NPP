import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProspectCustomerDto } from './dto/create-prospect-customer.dto';

@Injectable()
export class ProspectCustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(search?: string, type?: string, status?: string) {
    return this.prisma.prospectCustomer.findMany({
      where: {
        ...(search ? { name: { contains: search } } : {}),
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const prospect = await this.prisma.prospectCustomer.findUnique({ where: { id } });
    if (!prospect) throw new NotFoundException('Prospek tidak ditemukan');
    return prospect;
  }

  async create(dto: CreateProspectCustomerDto) {
    return this.prisma.prospectCustomer.create({ data: dto });
  }

  async update(id: string, dto: Partial<CreateProspectCustomerDto>) {
    await this.findOne(id);
    return this.prisma.prospectCustomer.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.prospectCustomer.delete({ where: { id } });
  }
}
