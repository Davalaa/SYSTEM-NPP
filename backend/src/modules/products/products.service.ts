import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateUnitConversionDto } from './dto/create-unit-conversion.dto';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async findAll(search?: string, categoryId?: string) {
    return this.prisma.product.findMany({
      where: {
        ...(categoryId ? { categoryId } : {}),
        ...(search
          ? {
              OR: [
                { code: { contains: search } },
                { name: { contains: search } },
                { category: { name: { contains: search } } },
              ],
            }
          : {}),
      },

      orderBy: {
        createdAt: 'desc',
      },

      include: {
        category: true,
        unitConversions: true,
      },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        unitConversions: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Produk tidak ditemukan');
    }

    return product;
  }

  async create(dto: CreateProductDto) {
    const existingProduct = await this.prisma.product.findUnique({
      where: {
        code: dto.code,
      },
    });

    if (existingProduct) {
      throw new ConflictException('Kode produk sudah digunakan');
    }

    if (dto.categoryId) {
      const category = await this.prisma.productCategory.findUnique({
        where: {
          id: dto.categoryId,
        },
      });

      if (!category) {
        throw new NotFoundException('Kategori produk tidak ditemukan');
      }
    }


    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          code: dto.code,
          name: dto.name,
          categoryId: dto.categoryId,
          unit: dto.unit,
          purchasePrice: dto.purchasePrice,
          sellingPrice: dto.sellingPrice,
          minimumStock: dto.minimumStock,
          regulatoryClass: dto.regulatoryClass,
          activeSubstance: dto.activeSubstance,
          dosageForm: dto.dosageForm,
          strength: dto.strength,
          productType: dto.productType,
          material: dto.material,
          size: dto.size,
          color: dto.color,
          tkdnPercent: dto.tkdnPercent,
          usageNote: dto.usageNote,
        },
      });

      await tx.productUnitConversion.create({
        data: {
          productId: product.id,
          unitName: product.unit,
          conversionFactor: 1,
          isBase: true,
        },
      });

      return tx.product.findUniqueOrThrow({
        where: { id: product.id },
        include: { category: true, unitConversions: true },
      });
    });
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id);

    if (dto.code) {
      const existingProduct = await this.prisma.product.findUnique({
        where: {
          code: dto.code,
        },
      });

      if (existingProduct && existingProduct.id !== id) {
        throw new ConflictException('Kode produk sudah digunakan');
      }
    }

    if (dto.categoryId) {
      const category = await this.prisma.productCategory.findUnique({
        where: {
          id: dto.categoryId,
        },
      });

      if (!category) {
        throw new NotFoundException('Kategori produk tidak ditemukan');
      }
    }

    const current = await this.prisma.product.findUnique({ where: { id } });

    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: {
          code: dto.code,
          name: dto.name,
          categoryId: dto.categoryId,
          unit: dto.unit,
          purchasePrice: dto.purchasePrice,
          sellingPrice: dto.sellingPrice,
          minimumStock: dto.minimumStock,
          regulatoryClass: dto.regulatoryClass,
          activeSubstance: dto.activeSubstance,
          dosageForm: dto.dosageForm,
          strength: dto.strength,
          productType: dto.productType,
          material: dto.material,
          size: dto.size,
          color: dto.color,
          tkdnPercent: dto.tkdnPercent,
          usageNote: dto.usageNote,
        },
      });

      // Jaga baris konversi satuan dasar tetap sinkron dengan Product.unit.
      if (dto.unit && current && dto.unit !== current.unit) {
        const clash = await tx.productUnitConversion.findUnique({
          where: { productId_unitName: { productId: id, unitName: dto.unit } },
        });

        if (clash && !clash.isBase) {
          // Kita harus menghapus clash (satuan lama) karena satuan tersebut
          // akan dijadikan satuan dasar (base) yang baru. Jika tidak dihapus,
          // saat baseUnit diupdate ke nama ini, akan terjadi error P2002 Unique Constraint.
          await tx.productUnitConversion.delete({ where: { id: clash.id } });
        }

        const baseUnit = await tx.productUnitConversion.findFirst({
          where: { productId: id, isBase: true },
        });

        if (baseUnit) {
          // Update existing base unit
          await tx.productUnitConversion.update({
            where: { id: baseUnit.id },
            data: { unitName: dto.unit },
          });
        } else {
          // If the DB was inconsistent and didn't have a base unit, create one.
          await tx.productUnitConversion.create({
            data: {
              productId: id,
              unitName: dto.unit,
              conversionFactor: 1,
              isBase: true,
            },
          });
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id },
        include: { category: true, unitConversions: true },
      });
    });
  }

  async remove(id: string) {
    const product = await this.findOne(id);

    const activeUsageCount = await this.prisma.stockBalance.count({
      where: {
        productId: id,
        quantity: { gt: 0 },
      },
    });

    if (activeUsageCount > 0) {
      throw new BadRequestException(
        'Produk tidak bisa dihapus karena masih memiliki stok di gudang',
      );
    }

    return this.prisma.product.delete({
      where: { id },
    });
  }

  async listUnitConversions(productId: string) {
    await this.findOne(productId);

    return this.prisma.productUnitConversion.findMany({
      where: { productId },
      orderBy: [{ isBase: 'desc' }, { unitName: 'asc' }],
    });
  }

  async addUnitConversion(productId: string, dto: CreateUnitConversionDto) {
    await this.findOne(productId);

    const existing = await this.prisma.productUnitConversion.findUnique({
      where: {
        productId_unitName: { productId, unitName: dto.unitName },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Satuan "${dto.unitName}" sudah terdaftar untuk produk ini`,
      );
    }

    return this.prisma.productUnitConversion.create({
      data: {
        productId,
        unitName: dto.unitName,
        conversionFactor: dto.conversionFactor,
        isBase: false,
      },
    });
  }

  async removeUnitConversion(productId: string, conversionId: string) {
    const conversion = await this.prisma.productUnitConversion.findUnique({
      where: { id: conversionId },
    });

    if (!conversion || conversion.productId !== productId) {
      throw new NotFoundException('Konversi satuan tidak ditemukan');
    }

    if (conversion.isBase) {
      throw new BadRequestException(
        'Satuan dasar produk tidak bisa dihapus. Ubah satuan dasar lewat form edit produk.',
      );
    }

    await this.prisma.productUnitConversion.delete({
      where: { id: conversionId },
    });

    return { message: 'Konversi satuan berhasil dihapus' };
  }
}
