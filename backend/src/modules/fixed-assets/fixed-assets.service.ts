import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateFixedAssetDto } from './dto/create-fixed-asset.dto';
import { AuditLogService } from '../audit-log/audit-log.service';

@Injectable()
export class FixedAssetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
    private readonly auditLog: AuditLogService,
  ) {}

  async findAll() {
    return this.prisma.fixedAsset.findMany({
      orderBy: { acquisitionDate: 'desc' },
      include: {
        createdBy: { select: { id: true, name: true } },
        cashBankAccount: { select: { code: true, name: true } },
      },
    });
  }

  async create(dto: CreateFixedAssetDto, createdById: string) {
    let cashBankCode: string | undefined;
    if (dto.source === 'NEW_PURCHASE' && dto.cashBankAccountId) {
      const bankAcc = await this.prisma.chartOfAccount.findUnique({
        where: { id: dto.cashBankAccountId },
      });
      if (bankAcc) cashBankCode = bankAcc.code;
    }

    const acquisitionDate = new Date(dto.acquisitionDate);
    // Tanah tidak disusutkan (tidak ada akun Akumulasi Penyusutan untuk
    // Tanah di COA) — paksa 0 di sumbernya supaya data yang tersimpan tetap
    // konsisten dengan jurnal yang benar-benar dibuat.
    const initialAccumulatedDepreciation =
      dto.source === 'OPENING_BALANCE' && dto.accountCode !== '18101000'
        ? dto.initialAccumulatedDepreciation ?? 0
        : 0;

    const asset = await this.prisma.$transaction(async (tx) => {
      const created = await tx.fixedAsset.create({
        data: {
          name: dto.name,
          accountCode: dto.accountCode,
          accountName: dto.accountName,
          source: dto.source,
          acquisitionDate,
          acquisitionCost: dto.acquisitionCost,
          initialAccumulatedDepreciation,
          cashBankAccountId: dto.source === 'NEW_PURCHASE' ? dto.cashBankAccountId : undefined,
          note: dto.note,
          createdById,
        },
      });

      // Auto journal — di DALAM transaksi ini (pakai `tx`) supaya aset +
      // jurnalnya rollback bareng-bareng kalau salah satunya gagal (kode
      // akun salah, guard isPostable, dll), bukan nyisain aset tanpa jurnal.
      if (dto.source === 'NEW_PURCHASE') {
        // Dr Akun Aset / Cr Bank spesifik (fallback Bank BNI)
        await this.accounting.journalFixedAssetPurchase(
          created.id,
          created.accountCode,
          Number(created.acquisitionCost),
          created.name,
          acquisitionDate,
          createdById,
          cashBankCode,
          tx,
        );
      } else {
        // Saldo Awal — Dr Akun Aset / Cr Akumulasi Penyusutan + Cr Laba Belum Dibagi
        await this.accounting.journalFixedAssetOpeningBalance(
          created.id,
          created.accountCode,
          Number(created.acquisitionCost),
          Number(created.initialAccumulatedDepreciation),
          created.name,
          acquisitionDate,
          createdById,
          tx,
        );
      }

      return created;
    });

    return {
      message: 'Aset tetap berhasil dicatat dan jurnal otomatis dibuat',
      asset,
    };
  }

  async remove(id: string, actingUser: { id: string; name: string }) {
    const asset = await this.prisma.fixedAsset.findUnique({ where: { id } });
    if (!asset) throw new NotFoundException('Aset tetap tidak ditemukan');

    // Dibungkus $transaction — lihat catatan sama di ManualExpensesService.remove().
    await this.prisma.$transaction(async (tx) => {
      await tx.journalEntry.deleteMany({
        where: { refType: 'FIXED_ASSET', refId: id },
      });
      await tx.fixedAsset.delete({ where: { id } });
      await this.auditLog.log({
        entityType: 'FIXED_ASSET',
        entityId: id,
        action: 'DELETE',
        userId: actingUser.id,
        userName: actingUser.name,
        summary: `Menghapus aset tetap "${asset.name}" senilai ${Number(asset.acquisitionCost).toLocaleString('id-ID')} (akun ${asset.accountCode})`,
        metadata: {
          name: asset.name,
          accountCode: asset.accountCode,
          acquisitionCost: Number(asset.acquisitionCost),
          acquisitionDate: asset.acquisitionDate,
        },
        tx,
      });
    });

    return { message: 'Aset tetap dihapus beserta jurnalnya' };
  }
}
