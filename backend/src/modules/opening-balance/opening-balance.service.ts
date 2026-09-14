import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { UpdateOpeningBalanceDto } from './dto/update-opening-balance.dto';
import { SetCashAccountsDto } from './dto/set-cash-accounts.dto';
import { SetShareAccountsDto } from './dto/set-share-accounts.dto';
import { AuditLogService } from '../audit-log/audit-log.service';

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
    private readonly auditLog: AuditLogService,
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
  async setCashAccounts(
    dto: SetCashAccountsDto,
    actingUser?: { id: string; name: string },
  ) {
    const asOfDate = new Date(dto.asOfDate);
    // Nilai "sebelum" diambil di luar transaksi cuma buat isi audit log
    // (bukan buat validasi) — kalaupun sedikit stale, dampaknya cuma
    // catatan log yang kurang presisi, bukan integritas data.
    const before = new Map(
      (await this.getCashAccounts()).map((a) => [a.code, a.amount]),
    );
    // Satu transaksi buat SEMUA akun dalam batch ini — kalau salah satu
    // akun gagal (kode salah, dll), semuanya di-rollback, bukan nyisain
    // sebagian akun ke-update dan sebagian enggak.
    await this.prisma.$transaction(async (tx) => {
      for (const entry of dto.accounts) {
        await this.accounting.journalOpeningBalanceCash(
          entry.code,
          entry.amount,
          asOfDate,
          actingUser?.id,
          tx,
        );

        const prevAmount = before.get(entry.code) ?? 0;
        if (prevAmount !== entry.amount) {
          await this.auditLog.log({
            entityType: 'OPENING_BALANCE_CASH',
            entityId: entry.code,
            action: 'SET',
            userId: actingUser?.id,
            userName: actingUser?.name,
            summary: `Mengubah saldo awal kas/bank akun ${entry.code} dari ${prevAmount.toLocaleString('id-ID')} ke ${entry.amount.toLocaleString('id-ID')}`,
            metadata: { code: entry.code, before: prevAmount, after: entry.amount },
            tx,
          });
        }
      }
    });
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
  async setShareAccounts(
    dto: SetShareAccountsDto,
    actingUser?: { id: string; name: string },
  ) {
    const asOfDate = new Date(dto.asOfDate);
    const before = new Map(
      (await this.getShareAccounts()).map((a) => [a.code, a.amount]),
    );
    await this.prisma.$transaction(async (tx) => {
      for (const entry of dto.accounts) {
        await this.accounting.journalOpeningBalanceShare(
          entry.code,
          entry.amount,
          asOfDate,
          actingUser?.id,
          tx,
        );

        const prevAmount = before.get(entry.code) ?? 0;
        if (prevAmount !== entry.amount) {
          await this.auditLog.log({
            entityType: 'OPENING_BALANCE_SHARE',
            entityId: entry.code,
            action: 'SET',
            userId: actingUser?.id,
            userName: actingUser?.name,
            summary: `Mengubah saldo awal saham akun ${entry.code} dari ${prevAmount.toLocaleString('id-ID')} ke ${entry.amount.toLocaleString('id-ID')}`,
            metadata: { code: entry.code, before: prevAmount, after: entry.amount },
            tx,
          });
        }
      }
    });
    return this.getShareAccounts();
  }
}
