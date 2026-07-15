import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateIncomingOotLetterDto } from './dto/create-incoming-oot-letter.dto';

@Injectable()
export class IncomingOotLettersService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly detailInclude = {
    customer: { select: { id: true, name: true, code: true } },
    salesOrder: { select: { id: true, salesOrderNo: true } },
    createdBy: { select: { id: true, name: true } },
  };

  async findAll(customerId?: string, salesOrderId?: string) {
    return this.prisma.incomingOotLetter.findMany({
      where: {
        ...(customerId ? { customerId } : {}),
        ...(salesOrderId ? { salesOrderId } : {}),
      },
      orderBy: { letterDate: 'desc' },
      include: this.detailInclude,
    });
  }

  async findOne(id: string) {
    const letter = await this.prisma.incomingOotLetter.findUnique({
      where: { id },
      include: this.detailInclude,
    });
    if (!letter) {
      throw new NotFoundException('Surat pesanan customer tidak ditemukan');
    }
    return letter;
  }

  async create(dto: CreateIncomingOotLetterDto, createdById: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
      select: { id: true },
    });
    if (!customer) {
      throw new BadRequestException('Customer tidak ditemukan');
    }

    if (dto.salesOrderId) {
      const salesOrder = await this.prisma.salesOrder.findUnique({
        where: { id: dto.salesOrderId },
        select: { id: true, customerId: true },
      });
      if (!salesOrder) {
        throw new BadRequestException('Sales Order tidak ditemukan');
      }
      if (salesOrder.customerId !== dto.customerId) {
        throw new BadRequestException(
          'Sales Order yang dipilih bukan milik customer ini',
        );
      }
    }

    const created = await this.prisma.incomingOotLetter.create({
      data: {
        customerId: dto.customerId,
        letterNo: dto.letterNo,
        letterDate: new Date(dto.letterDate),
        docTitle: dto.docTitle,
        salesOrderId: dto.salesOrderId,
        attachmentUrl: dto.attachmentUrl,
        note: dto.note,
        createdById,
      },
      select: { id: true },
    });

    return this.findOne(created.id);
  }

  async remove(id: string) {
    const letter = await this.prisma.incomingOotLetter.findUnique({ where: { id } });
    if (!letter) {
      throw new NotFoundException('Surat pesanan customer tidak ditemukan');
    }
    await this.prisma.incomingOotLetter.delete({ where: { id } });
    return { message: 'Surat pesanan customer dihapus' };
  }
}
