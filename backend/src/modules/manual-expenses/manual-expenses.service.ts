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
      include: {
        createdBy: { select: { id: true, name: true } },
        cashBankAccount: { select: { code: true, name: true } },
      },
    });
  }

  async create(dto: CreateManualExpenseDto, createdById: string) {
    let cashBankCode: string | undefined;
    if (dto.cashBankAccountId) {
      const bankAcc = await this.prisma.chartOfAccount.findUnique({
        where: { id: dto.cashBankAccountId },
      });
      if (bankAcc) cashBankCode = bankAcc.code;
    }

    const expense = await this.prisma.manualExpense.create({
      data: {
        date: new Date(dto.date),
        description: dto.description,
        accountCode: dto.accountCode,  // kode akun 8-digit dari COA
        accountName: dto.accountName,  // nama akun dari COA
        cashBankAccountId: dto.cashBankAccountId,
        amount: dto.amount,
        note: dto.note,
        createdById,
      },
    });

    // Auto journal: Dr {accountCode} / Cr Bank spesifik (fallback Bank BNI)
    await this.accounting.journalManualExpense(
      expense.id,
      Number(expense.amount),
      expense.description,
      expense.accountCode,  // pass kode akun langsung, tidak lagi enum category
      createdById,
      cashBankCode,
    );

    return {
      message: 'Pengeluaran berhasil dicatat dan jurnal otomatis dibuat',
      expense,
    };
  }

  async remove(id: string) {
    const e = await this.prisma.manualExpense.findUnique({ where: { id } });
    if (!e) throw new NotFoundException('Data pengeluaran tidak ditemukan');

    const journals = await this.prisma.journalEntry.findMany({
      where: { refType: 'MANUAL_EXPENSE', refId: id },
    });
    for (const j of journals) {
      await this.prisma.journalEntry.delete({ where: { id: j.id } });
    }

    await this.prisma.manualExpense.delete({ where: { id } });
    return { message: 'Pengeluaran dihapus beserta jurnalnya' };
  }
}
