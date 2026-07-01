import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(search?: string) {
    return this.prisma.product.findMany({
      where: search
        ? {
            OR: [
              {
                code: {
                  contains: search,
                },
              },
              {
                name: {
                  contains: search,
                },
              },
              {
                category: {
                  name: {
                    contains: search,
                  },
                },
              },
            ],
          }
        : undefined,

      orderBy: {
        createdAt: 'desc',
      },

      include: {
        category: true,
      },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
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

    return this.prisma.product.create({
      data: {
        code: dto.code,
        name: dto.name,
        categoryId: dto.categoryId,
        unit: dto.unit,
        purchasePrice: dto.purchasePrice,
        sellingPrice: dto.sellingPrice,
        minimumStock: dto.minimumStock,
      },
      include: {
        category: true,
      },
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

    return this.prisma.product.update({
      where: { id },
      data: {
        code: dto.code,
        name: dto.name,
        categoryId: dto.categoryId,
        unit: dto.unit,
        purchasePrice: dto.purchasePrice,
        sellingPrice: dto.sellingPrice,
        minimumStock: dto.minimumStock,
      },
      include: {
        category: true,
      },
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
}
