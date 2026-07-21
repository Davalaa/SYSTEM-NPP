import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { CreateFixedAssetDto } from './dto/create-fixed-asset.dto';

@Injectable()
export class FixedAssetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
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

    const asset = await this.prisma.fixedAsset.create({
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

    if (dto.source === 'NEW_PURCHASE') {
      // Auto journal: Dr Akun Aset / Cr Bank spesifik (fallback Bank BNI)
      await this.accounting.journalFixedAssetPurchase(
        asset.id,
        asset.accountCode,
        Number(asset.acquisitionCost),
        asset.name,
        acquisitionDate,
        createdById,
        cashBankCode,
      );
    } else {
      // Auto journal: Saldo Awal — Dr Akun Aset / Cr Akumulasi Penyusutan + Cr Laba Belum Dibagi
      await this.accounting.journalFixedAssetOpeningBalance(
        asset.id,
        asset.accountCode,
        Number(asset.acquisitionCost),
        Number(asset.initialAccumulatedDepreciation),
        asset.name,
        acquisitionDate,
        createdById,
      );
    }

    return {
      message: 'Aset tetap berhasil dicatat dan jurnal otomatis dibuat',
      asset,
    };
  }

  async remove(id: string) {
    const asset = await this.prisma.fixedAsset.findUnique({ where: { id } });
    if (!asset) throw new NotFoundException('Aset tetap tidak ditemukan');

    const journals = await this.prisma.journalEntry.findMany({
      where: { refType: 'FIXED_ASSET', refId: id },
    });
    for (const j of journals) {
      await this.prisma.journalEntry.delete({ where: { id: j.id } });
    }

    await this.prisma.fixedAsset.delete({ where: { id } });
    return { message: 'Aset tetap dihapus beserta jurnalnya' };
  }
}
