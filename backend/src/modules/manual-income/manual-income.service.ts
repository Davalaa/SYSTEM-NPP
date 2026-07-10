import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateManualIncomeDto } from './dto/create-manual-income.dto';

@Injectable()
export class ManualIncomeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  async findAll() {
    return this.prisma.manualIncome.findMany({
      orderBy: { date: 'desc' },
      include: { createdBy: { select: { id: true, name: true } } },
    });
  }

  async create(dto: CreateManualIncomeDto, createdById: string) {
    const income = await this.prisma.manualIncome.create({
      data: {
        date: new Date(dto.date),
        description: dto.description,
        category: dto.category,
        amount: dto.amount,
        note: dto.note,
        createdById,
      },
    });

    // Auto journal langsung saat pemasukan dicatat
    await this.accounting.journalManualIncome(
      income.id,
      Number(income.amount),
      income.description,
      createdById,
    );

    return {
      message: 'Pemasukan berhasil dicatat dan jurnal otomatis dibuat',
      income,
    };
  }

  async remove(id: string) {
    const i = await this.prisma.manualIncome.findUnique({ where: { id } });
    if (!i) throw new NotFoundException('Data pemasukan tidak ditemukan');
    await this.prisma.manualIncome.delete({ where: { id } });
    return { message: 'Pemasukan dihapus' };
  }
}
