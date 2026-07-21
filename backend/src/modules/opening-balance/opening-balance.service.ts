import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { UpdateOpeningBalanceDto } from './dto/update-opening-balance.dto';
import { SetCashAccountsDto } from './dto/set-cash-accounts.dto';
import { SetShareAccountsDto } from './dto/set-share-accounts.dto';

const DEFAULT_OPENING_BALANCE = {
  cashAndBank: 0,
  receivables: 0,
  payables: 0,
};

@Injectable()
export class OpeningBalanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  // Singleton: selalu kembalikan satu baris, buat default kalau belum ada
  async get() {
    const existing = await this.prisma.openingBalance.findFirst();
    if (existing) return existing;
    return this.prisma.openingBalance.create({ data: DEFAULT_OPENING_BALANCE });
  }

  async update(dto: UpdateOpeningBalanceDto) {
    const current = await this.get();
    return this.prisma.openingBalance.update({
      where: { id: current.id },
      data: {
        ...(dto.asOfDate ? { asOfDate: new Date(dto.asOfDate) } : {}),
        ...(dto.note !== undefined ? { note: dto.note } : {}),
      },
    });
  }

  // ─── Saldo Awal Kas & Bank per akun ───────────────────────────────
  // Dijurnal sungguhan ke GL (bukan angka tempelan di Neraca) — lihat
  // AccountingService.journalOpeningBalanceCash.

  /** Daftar akun kas/bank aktif + saldo awal yang sudah diset (0 kalau belum) */
  async getCashAccounts() {
    const bankAccounts = await this.accounting.getCashBankAccounts();
    return Promise.all(
      bankAccounts.map(async (acc) => {
        const journal = await this.accounting.findJournalByRef('OPENING_BALANCE', acc.id);
        const line = journal?.lines.find((l) => l.debitAccountId === acc.id);
        return {
          code: acc.code,
          name: acc.name,
          amount: line ? Number(line.amount) : 0,
          asOfDate: journal?.date ?? null,
        };
      }),
    );
  }

  /** Set/replace saldo awal per akun bank sekaligus (idempotent per akun) */
  async setCashAccounts(dto: SetCashAccountsDto, createdById?: string) {
    const asOfDate = new Date(dto.asOfDate);
    for (const entry of dto.accounts) {
      await this.accounting.journalOpeningBalanceCash(
        entry.code,
        entry.amount,
        asOfDate,
        createdById,
      );
    }
    return this.getCashAccounts();
  }

  // ─── Saldo Awal Saham per pemegang saham ──────────────────────────

  /** Daftar akun Saham aktif + saldo awal yang sudah diset (0 kalau belum) */
  async getShareAccounts() {
    const shareAccounts = await this.accounting.getShareAccounts();
    return Promise.all(
      shareAccounts.map(async (acc) => {
        const journal = await this.accounting.findJournalByRef('OPENING_BALANCE', acc.id);
        const line = journal?.lines.find((l) => l.creditAccountId === acc.id);
        return {
          code: acc.code,
          name: acc.name,
          amount: line ? Number(line.amount) : 0,
          asOfDate: journal?.date ?? null,
        };
      }),
    );
  }

  /** Set/replace saldo awal per akun saham sekaligus (idempotent per akun) */
  async setShareAccounts(dto: SetShareAccountsDto, createdById?: string) {
    const asOfDate = new Date(dto.asOfDate);
    for (const entry of dto.accounts) {
      await this.accounting.journalOpeningBalanceShare(
        entry.code,
        entry.amount,
        asOfDate,
        createdById,
      );
    }
    return this.getShareAccounts();
  }
}
