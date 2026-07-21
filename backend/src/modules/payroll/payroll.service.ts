import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreatePayrollDto } from './dto/create-payroll.dto';
import { MarkPayrollPaidDto } from './dto/mark-payroll-paid.dto';

@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  async findAll() {
    return this.prisma.payroll.findMany({
      orderBy: { payDate: 'desc' },
      include: {
        createdBy: { select: { id: true, name: true } },
        cashBankAccount: { select: { code: true, name: true } },
      },
    });
  }

  async create(dto: CreatePayrollDto, createdById: string) {
    return this.prisma.payroll.create({
      data: {
        employeeName: dto.employeeName,
        position: dto.position,
        amount: dto.amount,
        payDate: new Date(dto.payDate),
        period: dto.period,
        note: dto.note,
        status: 'DRAFT',
        createdById,
      },
    });
  }

  async markPaid(id: string, userId: string, dto?: MarkPayrollPaidDto) {
    const payroll = await this.prisma.payroll.findUnique({ where: { id } });
    if (!payroll) throw new NotFoundException('Data gaji tidak ditemukan');
    if (payroll.status === 'PAID')
      throw new BadRequestException('Gaji sudah berstatus PAID');

    let cashBankCode: string | undefined;
    if (dto?.cashBankAccountId) {
      const bankAcc = await this.prisma.chartOfAccount.findUnique({
        where: { id: dto.cashBankAccountId },
      });
      if (bankAcc) cashBankCode = bankAcc.code;
    }

    const updated = await this.prisma.payroll.update({
      where: { id },
      data: { status: 'PAID', cashBankAccountId: dto?.cashBankAccountId },
    });

    // Auto journal: Dr Beban Gaji Umum / Cr Bank spesifik (fallback Bank BNI)
    await this.accounting.journalPayrollPaid(
      id,
      Number(payroll.amount),
      payroll.employeeName,
      userId,
      cashBankCode,
    );

    return {
      message: 'Gaji berhasil dibayar dan jurnal otomatis dibuat',
      payroll: updated,
    };
  }

  async remove(id: string) {
    const payroll = await this.prisma.payroll.findUnique({ where: { id } });
    if (!payroll) throw new NotFoundException('Data gaji tidak ditemukan');
    if (payroll.status === 'PAID')
      throw new BadRequestException(
        'Gaji yang sudah dibayar tidak bisa dihapus',
      );
    await this.prisma.payroll.delete({ where: { id } });
    return { message: 'Data gaji dihapus' };
  }
}
