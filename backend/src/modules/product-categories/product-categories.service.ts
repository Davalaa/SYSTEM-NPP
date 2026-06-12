import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductCategoryDto } from './dto/create-product-category.dto';
import { UpdateProductCategoryDto } from './dto/update-product-category.dto';

@Injectable()
export class ProductCategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.productCategory.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        _count: {
          select: {
            products: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const category = await this.prisma.productCategory.findUnique({
      where: { id },
      include: {
        products: true,
      },
    });

    if (!category) {
      throw new NotFoundException('Kategori produk tidak ditemukan');
    }

    return category;
  }

  async create(dto: CreateProductCategoryDto) {
    const existingCategory = await this.prisma.productCategory.findUnique({
      where: {
        name: dto.name,
      },
    });

    if (existingCategory) {
      throw new ConflictException('Nama kategori sudah digunakan');
    }

    return this.prisma.productCategory.create({
      data: {
        name: dto.name,
      },
    });
  }

  async update(id: string, dto: UpdateProductCategoryDto) {
    await this.findOne(id);

    if (dto.name) {
      const existingCategory = await this.prisma.productCategory.findUnique({
        where: {
          name: dto.name,
        },
      });

      if (existingCategory && existingCategory.id !== id) {
        throw new ConflictException('Nama kategori sudah digunakan');
      }
    }

    return this.prisma.productCategory.update({
      where: { id },
      data: {
        name: dto.name,
      },
    });
  }

  async remove(id: string) {
    const category = await this.findOne(id);

    if (category.products.length > 0) {
      throw new ConflictException(
        'Kategori tidak bisa dihapus karena masih digunakan oleh produk',
      );
    }

    return this.prisma.productCategory.delete({
      where: { id },
    });
  }
}