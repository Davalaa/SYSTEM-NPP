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
        accountCode: dto.accountCode,  // kode akun 8-digit dari COA
        accountName: dto.accountName,  // nama akun dari COA
        amount: dto.amount,
        note: dto.note,
        createdById,
      },
    });

    // Auto journal: Dr Bank BNI (12201000) / Cr {accountCode}
    await this.accounting.journalManualIncome(
      income.id,
      Number(income.amount),
      income.description,
      income.accountCode,  // pass kode akun langsung, tidak lagi enum category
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
