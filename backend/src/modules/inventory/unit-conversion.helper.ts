import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

// Konversi (quantity, unitName) yang diinput di dokumen (SO/PO/Vendor Bill/
// Invoice) menjadi baseQuantity dalam satuan dasar produk (Product.unit),
// supaya stok (StockBalance/StockBatch, selalu dalam satuan dasar) selalu
// dihitung benar berapa pun satuan yang dipakai saat input.

type PrismaOrTx = Prisma.TransactionClient | { productUnitConversion: any };

export async function getConversionFactor(
  client: PrismaOrTx,
  productId: string,
  unitName: string,
  productName?: string,
): Promise<number> {
  const conversion = await client.productUnitConversion.findUnique({
    where: {
      productId_unitName: { productId, unitName },
    },
  });

  if (!conversion) {
    throw new BadRequestException(
      `Satuan "${unitName}" belum terdaftar untuk produk ${
        productName ?? productId
      }. Daftarkan dulu di menu Produk atau gunakan satuan dasar.`,
    );
  }

  return Number(conversion.conversionFactor);
}

export async function resolveBaseQuantity(
  client: PrismaOrTx,
  productId: string,
  unitName: string,
  quantity: number,
  productName?: string,
): Promise<number> {
  const factor = await getConversionFactor(
    client,
    productId,
    unitName,
    productName,
  );
  const baseQuantity = quantity * factor;

  if (!Number.isInteger(baseQuantity)) {
    throw new BadRequestException(
      `Konversi ${quantity} ${unitName} untuk produk ${
        productName ?? productId
      } menghasilkan pecahan pada satuan dasar. Gunakan satuan yang lebih kecil.`,
    );
  }

  return baseQuantity;
}
