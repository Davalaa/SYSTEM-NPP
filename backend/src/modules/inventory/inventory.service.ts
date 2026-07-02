import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { StockInDto } from './dto/stock-in.dto';
import { StockOutDto } from './dto/stock-out.dto';
import { StockAdjustmentDto } from './dto/stock-adjustment.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async getStockBalances() {
    return this.prisma.stockBalance.findMany({
      orderBy: {
        updatedAt: 'desc',
      },
      include: {
        product: {
          include: {
            category: true,
          },
        },
        warehouse: true,
      },
    });
  }

  async getStockMovements() {
    return this.prisma.stockMovement.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        product: {
          include: {
            category: true,
          },
        },
        warehouse: true,
      },
    });
  }

  async stockIn(dto: StockInDto) {
    await this.validateProductAndWarehouse(dto.productId, dto.warehouseId);

    return this.prisma.$transaction(async (tx) => {
      const stockBalance = await tx.stockBalance.upsert({
        where: {
          productId_warehouseId: {
            productId: dto.productId,
            warehouseId: dto.warehouseId,
          },
        },
        update: {
          quantity: {
            increment: dto.quantity,
          },
        },
        create: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
          quantity: dto.quantity,
        },
      });

      const stockMovement = await tx.stockMovement.create({
        data: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
          type: StockMovementType.IN,
          quantity: dto.quantity,
          referenceNo: dto.referenceNo,
          note: dto.note,
        },
      });

      return {
        message: 'Stok masuk berhasil dicatat',
        stockBalance,
        stockMovement,
      };
    });
  }

  async stockOut(dto: StockOutDto) {
    await this.validateProductAndWarehouse(dto.productId, dto.warehouseId);

    const existingBalance = await this.prisma.stockBalance.findUnique({
      where: {
        productId_warehouseId: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
        },
      },
    });

    if (!existingBalance || existingBalance.quantity < dto.quantity) {
      throw new BadRequestException('Stok tidak mencukupi');
    }

    return this.prisma.$transaction(async (tx) => {
      const stockBalance = await tx.stockBalance.update({
        where: {
          productId_warehouseId: {
            productId: dto.productId,
            warehouseId: dto.warehouseId,
          },
        },
        data: {
          quantity: {
            decrement: dto.quantity,
          },
        },
      });

      const stockMovement = await tx.stockMovement.create({
        data: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
          type: StockMovementType.OUT,
          quantity: dto.quantity,
          referenceNo: dto.referenceNo,
          note: dto.note,
        },
      });

      return {
        message: 'Stok keluar berhasil dicatat',
        stockBalance,
        stockMovement,
      };
    });
  }

  async stockAdjustment(dto: StockAdjustmentDto) {
    await this.validateProductAndWarehouse(dto.productId, dto.warehouseId);

    const existingBalance = await this.prisma.stockBalance.findUnique({
      where: {
        productId_warehouseId: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
        },
      },
    });

    const currentQuantity = existingBalance?.quantity ?? 0;
    const difference = dto.newQuantity - currentQuantity;

    return this.prisma.$transaction(async (tx) => {
      const stockBalance = await tx.stockBalance.upsert({
        where: {
          productId_warehouseId: {
            productId: dto.productId,
            warehouseId: dto.warehouseId,
          },
        },
        update: {
          quantity: dto.newQuantity,
        },
        create: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
          quantity: dto.newQuantity,
        },
      });

      const stockMovement = await tx.stockMovement.create({
        data: {
          productId: dto.productId,
          warehouseId: dto.warehouseId,
          type: StockMovementType.ADJUSTMENT,
          quantity: Math.abs(difference),
          referenceNo: dto.referenceNo,
          note:
            dto.note ??
            `Adjustment stok dari ${currentQuantity} menjadi ${dto.newQuantity}`,
        },
      });

      return {
        message: 'Adjustment stok berhasil dicatat',
        previousQuantity: currentQuantity,
        newQuantity: dto.newQuantity,
        difference,
        stockBalance,
        stockMovement,
      };
    });
  }

  async getReorderAlerts() {
    const balances = await this.prisma.stockBalance.findMany({
      include: {
        product: {
          include: {
            category: true,
          },
        },
        warehouse: true,
      },
    });

    return balances
      .filter((balance) => balance.quantity <= balance.product.minimumStock)
      .map((balance) => ({
        productId: balance.productId,
        productCode: balance.product.code,
        productName: balance.product.name,
        category: balance.product.category?.name ?? null,
        warehouseId: balance.warehouseId,
        warehouseName: balance.warehouse.name,
        currentStock: balance.quantity,
        minimumStock: balance.product.minimumStock,
        shortage: balance.product.minimumStock - balance.quantity,
        message: `Stok ${balance.product.name} di ${balance.warehouse.name} berada di bawah minimum`,
      }));
  }

  private async validateProductAndWarehouse(
    productId: string,
    warehouseId: string,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundException('Produk tidak ditemukan');
    }

    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: warehouseId },
    });

    if (!warehouse) {
      throw new NotFoundException('Gudang tidak ditemukan');
    }

    return { product, warehouse };
  }
}
