import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateOpeningBalanceDto } from './dto/update-opening-balance.dto';

const DEFAULT_OPENING_BALANCE = {
  cashAndBank: 0,
  receivables: 0,
  payables: 0,
};

@Injectable()
export class OpeningBalanceService {
  constructor(private readonly prisma: PrismaService) {}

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
        ...(dto.cashAndBank !== undefined ? { cashAndBank: dto.cashAndBank } : {}),
        ...(dto.receivables !== undefined ? { receivables: dto.receivables } : {}),
        ...(dto.payables !== undefined ? { payables: dto.payables } : {}),
        ...(dto.note !== undefined ? { note: dto.note } : {}),
      },
    });
  }
}
