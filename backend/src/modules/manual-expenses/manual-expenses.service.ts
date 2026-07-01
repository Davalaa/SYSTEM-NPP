import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateManualExpenseDto } from './dto/create-manual-expense.dto';

@Injectable()
export class ManualExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  async findAll() {
    return this.prisma.manualExpense.findMany({
      orderBy: { date: 'desc' },
      include: { createdBy: { select: { id: true, name: true } } },
    });
  }

  async create(dto: CreateManualExpenseDto, createdById: string) {
    const expense = await this.prisma.manualExpense.create({
      data: {
        date:        new Date(dto.date),
        description: dto.description,
        category:    dto.category,
        amount:      dto.amount,
        note:        dto.note,
        createdById,
      },
    });

    // Auto journal langsung saat pengeluaran dicatat
    await this.accounting.journalManualExpense(
      expense.id,
      Number(expense.amount),
      expense.description,
      expense.category,
      createdById,
    );

    return { message: 'Pengeluaran berhasil dicatat dan jurnal otomatis dibuat', expense };
  }

  async remove(id: string) {
    const e = await this.prisma.manualExpense.findUnique({ where: { id } });
    if (!e) throw new NotFoundException('Data pengeluaran tidak ditemukan');
    await this.prisma.manualExpense.delete({ where: { id } });
    return { message: 'Pengeluaran dihapus' };
  }
}
