import { Injectable, NotFoundException } from '@nestjs/common';
import { StockMovementType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { StockInDto } from './dto/stock-in.dto';
import { StockOutDto } from './dto/stock-out.dto';
import { StockAdjustmentDto } from './dto/stock-adjustment.dto';
import { stockIn, stockOut } from './stock.helper';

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

  // Stok per batch: NO, KD ITEM, NAMA ITEM, JUMLAH, SATUAN, HARGA, ED & BATCH
  async getStockBatches(warehouseId?: string) {
    const batches = await this.prisma.stockBatch.findMany({
      where: {
        quantity: { gt: 0 },
        ...(warehouseId ? { warehouseId } : {}),
      },
      orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
      include: {
        product: {
          include: { category: true },
        },
        warehouse: true,
      },
    });

    return batches.map((batch, index) => ({
      no: index + 1,
      id: batch.id,
      productId: batch.productId,
      kdItem: batch.product.code,
      namaItem: batch.product.name,
      category: batch.product.category?.name ?? null,
      jumlah: batch.quantity,
      satuan: batch.unit || batch.product.unit,
      harga: batch.price,
      expiryDate: batch.expiryDate,
      batchNumber: batch.batchNumber,
      warehouseId: batch.warehouseId,
      warehouseName: batch.warehouse.name,
      updatedAt: batch.updatedAt,
    }));
  }

  // Stok yang mendekati kadaluarsa (ED dalam N hari ke depan), untuk
  // peringatan antisipasi: prioritas dijual duluan (FEFO) atau diretur.
  // urgency: 'danger' (<=6 bulan), 'warning' (<=12 bulan).
  async getExpiringBatches(withinDays = 365) {
    const now = new Date();
    const threshold = new Date(
      now.getTime() + withinDays * 24 * 60 * 60 * 1000,
    );
    const dangerThreshold = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000);

    const batches = await this.prisma.stockBatch.findMany({
      where: {
        quantity: { gt: 0 },
        expiryDate: { not: null, lte: threshold },
      },
      orderBy: [{ expiryDate: 'asc' }],
      include: {
        product: { include: { category: true } },
        warehouse: true,
      },
    });

    return batches.map((batch) => {
      const daysUntilExpiry = batch.expiryDate
        ? Math.ceil(
            (batch.expiryDate.getTime() - now.getTime()) /
              (24 * 60 * 60 * 1000),
          )
        : null;

      return {
        id: batch.id,
        productId: batch.productId,
        kdItem: batch.product.code,
        namaItem: batch.product.name,
        category: batch.product.category?.name ?? null,
        jumlah: batch.quantity,
        satuan: batch.unit || batch.product.unit,
        expiryDate: batch.expiryDate,
        batchNumber: batch.batchNumber,
        warehouseId: batch.warehouseId,
        warehouseName: batch.warehouse.name,
        daysUntilExpiry,
        urgency:
          batch.expiryDate && batch.expiryDate <= dangerThreshold
            ? 'danger'
            : 'warning',
      };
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
    const { product } = await this.validateProductAndWarehouse(
      dto.productId,
      dto.warehouseId,
    );

    return this.prisma.$transaction(async (tx) => {
      const stockMovement = await stockIn(tx, {
        productId: dto.productId,
        warehouseId: dto.warehouseId,
        quantity: dto.quantity,
        batchNumber: dto.batchNumber,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        unit: dto.unit || product.unit,
        price: dto.price,
        referenceNo: dto.referenceNo,
        note: dto.note,
      });

      return {
        message: 'Stok masuk berhasil dicatat',
        stockMovement,
      };
    });
  }

  async stockOut(dto: StockOutDto) {
    const { product } = await this.validateProductAndWarehouse(
      dto.productId,
      dto.warehouseId,
    );

    return this.prisma.$transaction(async (tx) => {
      const { movement: stockMovement } = await stockOut(tx, {
        productId: dto.productId,
        warehouseId: dto.warehouseId,
        quantity: dto.quantity,
        batchNumber: dto.batchNumber,
        referenceNo: dto.referenceNo,
        note: dto.note,
        productName: product.name,
      });

      return {
        message: 'Stok keluar berhasil dicatat',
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
