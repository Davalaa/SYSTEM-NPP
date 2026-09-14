import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateManualIncomeDto } from './dto/create-manual-income.dto';
import { AuditLogService } from '../audit-log/audit-log.service';

@Injectable()
export class ManualIncomeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
    private readonly auditLog: AuditLogService,
  ) {}

  async findAll() {
    return this.prisma.manualIncome.findMany({
      orderBy: { date: 'desc' },
      include: {
        createdBy: { select: { id: true, name: true } },
        cashBankAccount: { select: { code: true, name: true } },
      },
    });
  }

  async create(dto: CreateManualIncomeDto, createdById: string) {
    let cashBankCode: string | undefined;
    if (dto.cashBankAccountId) {
      const bankAcc = await this.prisma.chartOfAccount.findUnique({
        where: { id: dto.cashBankAccountId },
      });
      if (bankAcc) cashBankCode = bankAcc.code;
    }

    const income = await this.prisma.manualIncome.create({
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

    // Auto journal: Dr Bank spesifik (fallback Bank BNI) / Cr {accountCode}
    await this.accounting.journalManualIncome(
      income.id,
      Number(income.amount),
      income.description,
      income.accountCode,  // pass kode akun langsung, tidak lagi enum category
      createdById,
      cashBankCode,
    );

    return {
      message: 'Pemasukan berhasil dicatat dan jurnal otomatis dibuat',
      income,
    };
  }

  async remove(id: string, actingUser: { id: string; name: string }) {
    const i = await this.prisma.manualIncome.findUnique({ where: { id } });
    if (!i) throw new NotFoundException('Data pemasukan tidak ditemukan');

    // Dibungkus $transaction — lihat catatan sama di ManualExpensesService.remove().
    await this.prisma.$transaction(async (tx) => {
      await tx.journalEntry.deleteMany({
        where: { refType: 'MANUAL_INCOME', refId: id },
      });
      await tx.manualIncome.delete({ where: { id } });
      await this.auditLog.log({
        entityType: 'MANUAL_INCOME',
        entityId: id,
        action: 'DELETE',
        userId: actingUser.id,
        userName: actingUser.name,
        summary: `Menghapus pemasukan "${i.description}" sebesar ${Number(i.amount).toLocaleString('id-ID')} (akun ${i.accountCode})`,
        metadata: {
          date: i.date,
          description: i.description,
          accountCode: i.accountCode,
          accountName: i.accountName,
          amount: Number(i.amount),
        },
        tx,
      });
    });

    return { message: 'Pemasukan dihapus beserta jurnalnya' };
  }
}
