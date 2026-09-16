import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOotOrderDto } from './dto/create-oot-order.dto';

const ROMAN_MONTHS = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII',
];

@Injectable()
export class OotOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly detailInclude = {
    vendor: true,
    createdBy: { select: { id: true, name: true } },
    items: { include: { product: { select: { id: true, name: true, code: true } } } },
  } satisfies Prisma.OotOrderInclude;

  async findAll() {
    return this.prisma.ootOrder.findMany({
      orderBy: { letterDate: 'desc' },
      include: this.detailInclude,
    });
  }

  async findOne(id: string) {
    const order = await this.prisma.ootOrder.findUnique({
      where: { id },
      include: this.detailInclude,
    });

    if (!order) {
      throw new NotFoundException('Surat OOT tidak ditemukan');
    }

    return order;
  }

  // Nomor surat: {docCode}/NPP/{urut 3 digit}/{bulan romawi}/{tahun} — urut
  // jalan per tahun kalender DAN per jenis dokumen (docCode), reset ke 001
  // tiap 1 Januari. Tiap jenis surat (OOT, Prekursor, dll) punya deret nomor
  // sendiri-sendiri, tidak berbagi urutan.
  private async generateLetterNo(
    tx: Prisma.TransactionClient,
    letterDate: Date,
    docCode: string,
  ): Promise<string> {
    const year = letterDate.getFullYear();
    const month = letterDate.getMonth();
    const startOfYear = new Date(year, 0, 1);
    const startOfNextYear = new Date(year + 1, 0, 1);

    const count = await tx.ootOrder.count({
      where: {
        docCode,
        letterDate: { gte: startOfYear, lt: startOfNextYear },
      },
    });

    const seq = String(count + 1).padStart(3, '0');
    return `${docCode}/NPP/${seq}/${ROMAN_MONTHS[month]}/${year}`;
  }

  async create(dto: CreateOotOrderDto, createdById: string) {
    const letterDate = dto.letterDate ? new Date(dto.letterDate) : new Date();
    const docCode = dto.docCode?.trim() || 'OOT';
    const docTitle =
      dto.docTitle?.trim() ||
      'SURAT PESANAN OBAT MENGANDUNG OBAT-OBAT TERTENTU';

    return this.prisma.$transaction(async (tx) => {
      const letterNo = await this.generateLetterNo(tx, letterDate, docCode);

      const created = await tx.ootOrder.create({
        data: {
          letterNo,
          docCode,
          docTitle,
          letterDate,
          vendorId: dto.vendorId,
          note: dto.note,
          introText: dto.introText,
          createdById,
          items: {
            create: dto.items.map((item) => ({
              productId: item.productId,
              namaObat: item.namaObat,
              zatAktif: item.zatAktif,
              bentukSediaan: item.bentukSediaan,
              kekuatan: item.kekuatan,
              jumlah: item.jumlah,
            })),
          },
        },
        select: { id: true },
      });

      return tx.ootOrder.findUniqueOrThrow({
        where: { id: created.id },
        include: this.detailInclude,
      });
    });
  }

  async remove(id: string) {
    const order = await this.prisma.ootOrder.findUnique({ where: { id } });
    if (!order) {
      throw new NotFoundException('Surat OOT tidak ditemukan');
    }
    await this.prisma.ootOrder.delete({ where: { id } });
    return { message: 'Surat OOT dihapus' };
  }
}
