import { BadRequestException } from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';

// Helper stok batch-aware yang dipakai lintas modul (inventory, vendor bills,
// invoices) di dalam transaksi Prisma yang sama, supaya StockBatch,
// StockBalance (agregat), dan StockMovement selalu konsisten.

type Tx = Prisma.TransactionClient;

export interface StockInParams {
  productId: string;
  warehouseId: string;
  quantity: number;
  batchNumber?: string | null;
  expiryDate?: Date | null;
  unit?: string | null;
  price?: number | Prisma.Decimal | null;
  referenceNo?: string | null;
  note?: string | null;
  createdById?: string | null;
}

export interface StockOutParams {
  productId: string;
  warehouseId: string;
  quantity: number;
  batchNumber?: string | null;
  referenceNo?: string | null;
  note?: string | null;
  createdById?: string | null;
  productName?: string; // hanya untuk pesan error yang lebih jelas
  fallbackUnitCost?: number; // dipakai untuk stok lama tanpa data batch
}

export async function stockIn(tx: Tx, params: StockInParams) {
  const batchNumber = params.batchNumber?.trim() || null;

  if (batchNumber) {
    await tx.stockBatch.upsert({
      where: {
        productId_warehouseId_batchNumber: {
          productId: params.productId,
          warehouseId: params.warehouseId,
          batchNumber,
        },
      },
      update: {
        quantity: { increment: params.quantity },
        ...(params.expiryDate ? { expiryDate: params.expiryDate } : {}),
        ...(params.unit ? { unit: params.unit } : {}),
        ...(params.price != null ? { price: params.price } : {}),
      },
      create: {
        productId: params.productId,
        warehouseId: params.warehouseId,
        batchNumber,
        expiryDate: params.expiryDate ?? null,
        unit: params.unit ?? '',
        price: params.price ?? 0,
        quantity: params.quantity,
      },
    });
  }

  await tx.stockBalance.upsert({
    where: {
      productId_warehouseId: {
        productId: params.productId,
        warehouseId: params.warehouseId,
      },
    },
    update: { quantity: { increment: params.quantity } },
    create: {
      productId: params.productId,
      warehouseId: params.warehouseId,
      quantity: params.quantity,
    },
  });

  return tx.stockMovement.create({
    data: {
      productId: params.productId,
      warehouseId: params.warehouseId,
      type: StockMovementType.IN,
      quantity: params.quantity,
      unit: params.unit ?? null,
      price: params.price ?? null,
      batchNumber,
      expiryDate: params.expiryDate ?? null,
      referenceNo: params.referenceNo ?? null,
      note: params.note ?? null,
      createdById: params.createdById ?? null,
    },
  });
}

export async function stockOut(tx: Tx, params: StockOutParams) {
  const label = params.productName ?? params.productId;
  const batchNumber = params.batchNumber?.trim() || null;

  // Kunci baris saldo stok ini dulu (FOR UPDATE) sebelum divalidasi — tanpa
  // ini, dua invoice buat produk+gudang yang sama yang dibuat nyaris
  // bersamaan bisa sama-sama baca saldo yang sama, sama-sama lolos validasi
  // "stok cukup", dan sama-sama motong stok → total kepotong melebihi yang
  // sebenarnya ada (oversell / stok jadi minus). Sama kelas bug-nya dengan
  // race condition nomor dokumen yang sudah diperbaiki 2026-07-20.
  await tx.$queryRaw`SELECT quantity FROM stock_balances WHERE productId = ${params.productId} AND warehouseId = ${params.warehouseId} FOR UPDATE`;

  const balance = await tx.stockBalance.findUnique({
    where: {
      productId_warehouseId: {
        productId: params.productId,
        warehouseId: params.warehouseId,
      },
    },
  });

  if (!balance || balance.quantity < params.quantity) {
    throw new BadRequestException(
      `Stok produk ${label} tidak mencukupi. Tersedia: ${balance?.quantity ?? 0}, dibutuhkan: ${params.quantity}`,
    );
  }

  let expiryDate: Date | null = null;
  let totalCost = 0;

  if (batchNumber) {
    // Potong dari batch spesifik yang diminta
    const batch = await tx.stockBatch.findUnique({
      where: {
        productId_warehouseId_batchNumber: {
          productId: params.productId,
          warehouseId: params.warehouseId,
          batchNumber,
        },
      },
    });

    if (!batch || batch.quantity < params.quantity) {
      throw new BadRequestException(
        `Stok batch ${batchNumber} untuk produk ${label} tidak mencukupi. Tersedia: ${batch?.quantity ?? 0}, dibutuhkan: ${params.quantity}`,
      );
    }

    expiryDate = batch.expiryDate;
    totalCost = Number(batch.price) * params.quantity;

    await tx.stockBatch.update({
      where: { id: batch.id },
      data: { quantity: { decrement: params.quantity } },
    });
  } else {
    // Tanpa batch spesifik: potong secara FEFO (ED terdekat lebih dulu)
    // agar data batch tetap sinkron dengan agregat.
    const batches = await tx.stockBatch.findMany({
      where: {
        productId: params.productId,
        warehouseId: params.warehouseId,
        quantity: { gt: 0 },
      },
      orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
    });

    let remaining = params.quantity;
    for (const batch of batches) {
      if (remaining <= 0) break;
      const take = Math.min(batch.quantity, remaining);
      await tx.stockBatch.update({
        where: { id: batch.id },
        data: { quantity: { decrement: take } },
      });
      totalCost += Number(batch.price) * take;
      remaining -= take;
    }
    // Sisa (stok lama tanpa data batch) tetap dipotong dari agregat saja,
    // pakai fallbackUnitCost (mis. purchasePrice produk) untuk estimasi HPP.
    if (remaining > 0) {
      totalCost += remaining * (params.fallbackUnitCost ?? 0);
    }
  }

  await tx.stockBalance.update({
    where: {
      productId_warehouseId: {
        productId: params.productId,
        warehouseId: params.warehouseId,
      },
    },
    data: { quantity: { decrement: params.quantity } },
  });

  const movement = await tx.stockMovement.create({
    data: {
      productId: params.productId,
      warehouseId: params.warehouseId,
      type: StockMovementType.OUT,
      quantity: params.quantity,
      batchNumber,
      expiryDate,
      referenceNo: params.referenceNo ?? null,
      note: params.note ?? null,
      createdById: params.createdById ?? null,
    },
  });

  return { movement, totalCost };
}
