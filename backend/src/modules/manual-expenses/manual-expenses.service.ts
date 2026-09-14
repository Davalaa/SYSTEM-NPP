import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateManualExpenseDto } from './dto/create-manual-expense.dto';
import { AuditLogService } from '../audit-log/audit-log.service';

@Injectable()
export class ManualExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
    private readonly auditLog: AuditLogService,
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

  async remove(id: string, actingUser: { id: string; name: string }) {
    const e = await this.prisma.manualExpense.findUnique({ where: { id } });
    if (!e) throw new NotFoundException('Data pengeluaran tidak ditemukan');

    // Dibungkus $transaction — sebelumnya hapus jurnal & hapus data
    // pengeluaran ini dua query terpisah, jadi kalau crash di tengah bisa
    // nyisain salah satu (jurnal kehapus tapi datanya masih ada, atau
    // sebaliknya). Sekarang dua-duanya sukses/gagal bareng, termasuk
    // audit log-nya (satu-satunya jejak yang tersisa setelah data ini
    // hilang permanen).
    await this.prisma.$transaction(async (tx) => {
      await tx.journalEntry.deleteMany({
        where: { refType: 'MANUAL_EXPENSE', refId: id },
      });
      await tx.manualExpense.delete({ where: { id } });
      await this.auditLog.log({
        entityType: 'MANUAL_EXPENSE',
        entityId: id,
        action: 'DELETE',
        userId: actingUser.id,
        userName: actingUser.name,
        summary: `Menghapus pengeluaran "${e.description}" sebesar ${Number(e.amount).toLocaleString('id-ID')} (akun ${e.accountCode})`,
        metadata: {
          date: e.date,
          description: e.description,
          accountCode: e.accountCode,
          accountName: e.accountName,
          amount: Number(e.amount),
        },
        tx,
      });
    });

    return { message: 'Pengeluaran dihapus beserta jurnalnya' };
  }
}
