import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OpeningBalanceItemType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOpeningBalanceItemDto } from './dto/create-opening-balance-item.dto';
import { CreateSettlementDto } from './dto/create-settlement.dto';

export interface DateRange {
  from?: Date;
  to?: Date;
}

@Injectable()
export class OpeningBalanceItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(type?: OpeningBalanceItemType) {
    const items = await this.prisma.openingBalanceItem.findMany({
      where: type ? { type } : {},
      include: {
        customer: { select: { id: true, name: true, code: true } },
        vendor: { select: { id: true, name: true, code: true } },
        settlements: { orderBy: { settlementDate: 'desc' } },
      },
      orderBy: { originalDate: 'asc' },
    });

    return items.map((item) => this.withRemaining(item));
  }

  async findOne(id: string) {
    const item = await this.prisma.openingBalanceItem.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, name: true, code: true } },
        vendor: { select: { id: true, name: true, code: true } },
        settlements: {
          orderBy: { settlementDate: 'desc' },
          include: { createdBy: { select: { id: true, name: true } } },
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Item saldo awal tidak ditemukan');
    }

    return this.withRemaining(item);
  }

  async create(dto: CreateOpeningBalanceItemDto) {
    if (dto.type === 'RECEIVABLE' && !dto.customerId) {
      throw new BadRequestException('Piutang awal wajib pilih pelanggan');
    }
    if (dto.type === 'PAYABLE' && !dto.vendorId) {
      throw new BadRequestException('Hutang awal wajib pilih vendor');
    }

    return this.prisma.openingBalanceItem.create({
      data: {
        type: dto.type,
        customerId: dto.type === 'RECEIVABLE' ? dto.customerId : null,
        vendorId: dto.type === 'PAYABLE' ? dto.vendorId : null,
        description: dto.description,
        originalDate: dto.originalDate ? new Date(dto.originalDate) : new Date(),
        amount: dto.amount,
        note: dto.note,
      },
      include: {
        customer: { select: { id: true, name: true, code: true } },
        vendor: { select: { id: true, name: true, code: true } },
      },
    });
  }

  async remove(id: string) {
    const item = await this.prisma.openingBalanceItem.findUnique({
      where: { id },
      include: { settlements: true },
    });
    if (!item) {
      throw new NotFoundException('Item saldo awal tidak ditemukan');
    }
    if (item.settlements.length > 0) {
      throw new BadRequestException(
        'Item yang sudah punya riwayat pelunasan tidak bisa dihapus',
      );
    }
    await this.prisma.openingBalanceItem.delete({ where: { id } });
    return { message: 'Item saldo awal dihapus' };
  }

  async createSettlement(
    itemId: string,
    dto: CreateSettlementDto,
    createdById: string,
  ) {
    const item = await this.findOne(itemId);

    if (item.remaining <= 0) {
      throw new BadRequestException('Item ini sudah lunas');
    }

    const amount = dto.amount ?? item.remaining;
    if (amount <= 0) {
      throw new BadRequestException('Jumlah pelunasan harus lebih besar dari 0');
    }
    if (amount > item.remaining) {
      throw new BadRequestException(
        `Jumlah pelunasan melebihi sisa (sisa: ${item.remaining})`,
      );
    }

    const settlement = await this.prisma.openingBalanceSettlement.create({
      data: {
        openingBalanceItemId: itemId,
        amount,
        settlementDate: dto.settlementDate ? new Date(dto.settlementDate) : new Date(),
        note: dto.note,
        createdById,
      },
    });

    return {
      message: 'Pelunasan berhasil dicatat',
      settlement,
      item: await this.findOne(itemId),
    };
  }

  private withRemaining<
    T extends { amount: Prisma.Decimal; settlements: { amount: Prisma.Decimal }[] },
  >(item: T) {
    const settled = item.settlements.reduce((sum, s) => sum + Number(s.amount), 0);
    const remaining = Number(item.amount) - settled;
    return { ...item, settledAmount: settled, remaining };
  }

  // ─── Dipakai lintas modul (Reports, Accounting) ────────────────────

  /**
   * Total sisa piutang/hutang awal yang belum lunas — dipakai Neraca.
   * `asOfDate` opsional untuk hitung per titik waktu tertentu (item yang
   * originalDate-nya setelah asOfDate, dan settlement setelah asOfDate,
   * tidak ikut dihitung) — konsisten dengan cara getBalanceSheet menghitung
   * bagian lain.
   */
  async getOutstandingTotals(asOfDate?: Date) {
    const items = await this.prisma.openingBalanceItem.findMany({
      where: asOfDate ? { originalDate: { lte: asOfDate } } : {},
      include: {
        settlements: asOfDate ? { where: { settlementDate: { lte: asOfDate } } } : true,
      },
    });

    let receivables = 0;
    let payables = 0;
    for (const item of items) {
      const settled = item.settlements.reduce((s, x) => s + Number(x.amount), 0);
      const remaining = Number(item.amount) - settled;
      if (item.type === 'RECEIVABLE') receivables += remaining;
      else payables += remaining;
    }
    return { receivables, payables };
  }

  /**
   * Total nilai GROSS (belum dikurangi settlement) piutang/hutang awal —
   * dipakai Neraca untuk entri penyeimbang ekuitas (saldo awal migrasi diakui
   * penuh sekali di ekuitas saat pertama kali dicatat, tidak berubah lagi
   * oleh settlement berikutnya — beda dengan getOutstandingTotals yang
   * menghitung SISA setelah settlement).
   */
  async getGrossTotals(asOfDate?: Date) {
    const items = await this.prisma.openingBalanceItem.findMany({
      where: asOfDate ? { originalDate: { lte: asOfDate } } : {},
    });

    let receivables = 0;
    let payables = 0;
    for (const item of items) {
      if (item.type === 'RECEIVABLE') receivables += Number(item.amount);
      else payables += Number(item.amount);
    }
    return { receivables, payables };
  }

  /** Total nilai settlement (arus kas) dalam rentang tanggal — dipakai Cashflow/Lap. Pemasukan-Pengeluaran. */
  async getSettlementTotals(type: OpeningBalanceItemType, range: DateRange = {}) {
    const result = await this.prisma.openingBalanceSettlement.aggregate({
      where: {
        item: { type },
        ...(range.from || range.to
          ? {
              settlementDate: {
                ...(range.from ? { gte: range.from } : {}),
                ...(range.to ? { lte: range.to } : {}),
              },
            }
          : {}),
      },
      _sum: { amount: true },
    });
    return Number(result._sum.amount ?? 0);
  }

  /** Daftar settlement dalam rentang tanggal — dipakai Lap. Pemasukan/Pengeluaran. */
  async getSettlementsInRange(type: OpeningBalanceItemType, range: DateRange = {}) {
    return this.prisma.openingBalanceSettlement.findMany({
      where: {
        item: { type },
        ...(range.from || range.to
          ? {
              settlementDate: {
                ...(range.from ? { gte: range.from } : {}),
                ...(range.to ? { lte: range.to } : {}),
              },
            }
          : {}),
      },
      include: {
        item: {
          include: {
            customer: { select: { id: true, name: true } },
            vendor: { select: { id: true, name: true } },
          },
        },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { settlementDate: 'desc' },
    });
  }

  /** Item yang masih ada sisa (belum lunas penuh) — dipakai AR/AP Aging. */
  async getOpenItems(type: OpeningBalanceItemType) {
    const items = await this.findAll(type);
    return items.filter((item) => item.remaining > 0.0001);
  }
}
