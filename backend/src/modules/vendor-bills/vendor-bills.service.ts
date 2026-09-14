import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PurchaseOrderStatus, VendorBillStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { VendorPaymentsService } from '../vendor-payments/vendor-payments.service';
import { stockIn, stockOut } from '../inventory/stock.helper';
import {
  getConversionFactor,
  resolveBaseQuantity,
} from '../inventory/unit-conversion.helper';
import { CreateVendorBillDto } from './dto/create-vendor-bill.dto';
import { CreateVendorBillFromPurchaseOrderDto } from './dto/create-vendor-bill-from-purchase-order.dto';
import { generateDocNo } from '../../common/doc-number.helper';
import { AuditLogService } from '../audit-log/audit-log.service';

@Injectable()
export class VendorBillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
    private readonly vendorPayments: VendorPaymentsService,
    private readonly auditLog: AuditLogService,
  ) {}

  async findAll() {
    return this.prisma.vendorBill.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        vendor: true,
        warehouse: true,
        createdBy: true,
        vendorPayments: true,
        items: {
          include: {
            product: true,
          },
        },
        purchaseOrder: {
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const vendorBill = await this.prisma.vendorBill.findUnique({
      where: {
        id,
      },
      include: {
        vendor: true,
        warehouse: true,
        createdBy: true,
        vendorPayments: true,
        items: {
          include: {
            product: true,
          },
        },
        purchaseOrder: {
          include: {
            vendor: true,
            buyer: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    if (!vendorBill) {
      throw new NotFoundException('Vendor bill tidak ditemukan');
    }

    return vendorBill;
  }

  /**
   * Input faktur vendor langsung (tanpa harus lewat PO) — sekaligus
   * penerimaan barang: stok masuk per batch berdasarkan item faktur.
   * Vendor bisa mengirim sebagian dari PR (tergantung stok mereka),
   * jadi item diinput sesuai faktur yang datang, bukan sesuai PR.
   * Pembayaran ke vendor selalu berdasarkan faktur ini.
   */
  async create(dto: CreateVendorBillDto, createdById: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: dto.vendorId },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor tidak ditemukan');
    }

    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: dto.warehouseId },
    });
    if (!warehouse) {
      throw new BadRequestException('Gudang tidak ditemukan');
    }

    const products = await this.prisma.product.findMany({
      where: { id: { in: dto.items.map((i) => i.productId) } },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of dto.items) {
      if (!productMap.has(item.productId)) {
        throw new BadRequestException(
          `Product tidak ditemukan: ${item.productId}`,
        );
      }
    }

    // Hitung total per item: qty * harga * (1 - disc%) + PPN per item
    const calculatedItems = await Promise.all(
      dto.items.map(async (item) => {
        const product = productMap.get(item.productId)!;
        const unit = item.unit || product.unit;
        const discountPct = item.discount ?? 0;
        const lineTotal = item.quantity * item.price * (1 - discountPct / 100);
        const taxRate = item.taxRate ?? 0;
        const taxAmount = lineTotal * (taxRate / 100);
        const factor = await getConversionFactor(
          this.prisma,
          item.productId,
          unit,
          product.name,
        );
        const baseQuantity = await resolveBaseQuantity(
          this.prisma,
          item.productId,
          unit,
          item.quantity,
          product.name,
        );

        return {
          productId: item.productId,
          unit,
          quantity: item.quantity,
          baseQuantity,
          // basePrice = harga satuan EXCLUSIVE PPN (DPP per unit dasar).
          // item.price adalah harga satuan sebelum PPN (lineTotal = qty * price * (1-disc%),
          // tanpa termasuk taxAmount), jadi basePrice = DPP per unit dasar — SUDAH BENAR.
          // Jangan ubah ini ke grandTotal/unit, nanti HPP di StockBatch jadi inclusive PPN.
          basePrice: item.price / factor,
          baseUnit: product.unit,
          price: item.price,
          discount: discountPct,
          taxRate,
          taxAmount,
          expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
          batchNumber: item.batchNumber?.trim() || null,
          total: lineTotal,
        };
      }),
    );

    const subtotal = calculatedItems.reduce((sum, i) => sum + i.total, 0);
    const totalItemTax = calculatedItems.reduce(
      (sum, i) => sum + i.taxAmount,
      0,
    );
    const discount = dto.discount ?? 0;
    const grandTotal = subtotal - discount + totalItemTax;

    // Format: {seq}/VB/{MMYY} — contoh: 0012/VB/0726
    // Kode 'VB' = Vendor Bill (tagihan dari vendor), urut reset setiap bulan.
    const billDateObj = dto.billDate ? new Date(dto.billDate) : new Date();

    const vendorBill = await this.prisma.$transaction(async (tx) => {
      const vendorBillNo = await generateDocNo({
        prisma: tx,
        docCode: 'VB',
        fieldName: 'vendorBillNo',
        tableName: 'vendor_bills',
        date: billDateObj,
      });

      const bill = await tx.vendorBill.create({
        data: {
          vendorBillNo,
          vendorInvoiceNo: dto.vendorInvoiceNo,
          vendorId: dto.vendorId,
          warehouseId: dto.warehouseId,
          status: VendorBillStatus.UNPAID,
          billDate: dto.billDate ? new Date(dto.billDate) : new Date(),
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
          subtotal,
          discount,
          tax: totalItemTax,
          grandTotal,
          note: dto.note,
          createdById,
          items: {
            create: calculatedItems.map(
              ({ basePrice, baseUnit, ...item }) => item,
            ),
          },
        },
        include: {
          vendor: true,
          warehouse: true,
          createdBy: true,
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      // Stok masuk per item faktur (dengan ED & batch)
      for (const item of calculatedItems) {
        const product = productMap.get(item.productId)!;
        await stockIn(tx, {
          productId: item.productId,
          warehouseId: dto.warehouseId,
          quantity: item.baseQuantity,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate,
          unit: item.baseUnit,
          price: item.basePrice,
          referenceNo: bill.vendorBillNo,
          note: `Penerimaan barang dari faktur vendor ${
            dto.vendorInvoiceNo || bill.vendorBillNo
          } (${vendor.name}) - ${product.name}`,
          createdById,
        });
      }

      // Auto journal: Persediaan+PPN Masukan (D) vs Hutang Usaha (K) — di
      // DALAM transaksi ini (pakai `tx`) supaya bill+stok+jurnal
      // rollback bareng-bareng kalau ada yang gagal, bukan lagi jalan
      // setelah transaksi commit.
      await this.accounting.journalVendorBillCreated(
        bill.id,
        calculatedItems.map((item) => ({
          subtotal: item.total,      // DPP per item (harga before PPN)
          taxAmount: item.taxAmount, // PPN per item
        })),
        {
          discount: Number(bill.discount),
          createdById,
          tx,
        }
      );

      return bill;
    });

    return {
      message: 'Faktur vendor berhasil dicatat dan stok barang masuk ke gudang',
      vendorBill,
    };
  }

  /**
   * Input faktur vendor untuk PO tertentu — sekaligus penerimaan barang.
   * Satu PO boleh punya banyak Vendor Bill (satu per kedatangan/faktur),
   * karena vendor bisa mengirim bertahap. Stok masuk per baris di sini,
   * dengan ED & batch wajib diisi (dokumen penerimaan resmi). Status PO
   * dihitung ulang jadi RECEIVED (semua item sudah tertagih penuh) atau
   * PARTIALLY_RECEIVED (masih ada sisa).
   */
  async createFromPurchaseOrder(
    purchaseOrderId: string,
    dto: CreateVendorBillFromPurchaseOrderDto,
    createdById: string,
  ) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: dto.warehouseId },
    });
    if (!warehouse) {
      throw new BadRequestException('Gudang tidak ditemukan');
    }

    // Format: {seq}/VB/{MMYY} — contoh: 0012/VB/0726
    // Kode 'VB' = Vendor Bill dari PO, urut reset setiap bulan.
    const billDateFromPo = dto.billDate ? new Date(dto.billDate) : new Date();

    const vendorBill = await this.prisma.$transaction(async (tx) => {
      // Kunci baris PO ini dulu (FOR UPDATE) SEBELUM baca "sudah ditagih
      // berapa" — supaya dua vendor bill dari PO yang sama yang dibuat
      // nyaris bersamaan gak dua-duanya baca sisa qty yang sama dan
      // sama-sama lolos validasi (over-receipt melebihi PO aslinya).
      await tx.$queryRaw`SELECT id FROM purchase_orders WHERE id = ${purchaseOrderId} FOR UPDATE`;

      const purchaseOrder = await tx.purchaseOrder.findUnique({
        where: { id: purchaseOrderId },
        include: {
          vendor: true,
          items: { include: { product: true } },
        },
      });

      if (!purchaseOrder) {
        throw new NotFoundException('Purchase order tidak ditemukan');
      }

      if (
        purchaseOrder.status !== PurchaseOrderStatus.ORDERED &&
        purchaseOrder.status !== PurchaseOrderStatus.PARTIALLY_RECEIVED
      ) {
        throw new BadRequestException(
          'Vendor bill hanya bisa dibuat dari purchase order berstatus ORDERED atau PARTIALLY_RECEIVED',
        );
      }

      const poItemMap = new Map(purchaseOrder.items.map((i) => [i.id, i]));
      for (const item of dto.items) {
        if (!poItemMap.has(item.purchaseOrderItemId)) {
          throw new BadRequestException(
            `Item purchase order tidak ditemukan: ${item.purchaseOrderItemId}`,
          );
        }
      }

      // Sudah ditagih sebelumnya per baris PO (dari bill non-cancelled) —
      // dibaca SETELAH lock, jadi angkanya gak basi.
      const previousBillItems = await tx.vendorBillItem.findMany({
        where: {
          purchaseOrderItemId: {
            in: purchaseOrder.items.map((i) => i.id),
          },
          vendorBill: { status: { not: VendorBillStatus.CANCELLED } },
        },
      });
      const alreadyBilled = new Map<string, number>();
      for (const bi of previousBillItems) {
        if (!bi.purchaseOrderItemId) continue;
        alreadyBilled.set(
          bi.purchaseOrderItemId,
          (alreadyBilled.get(bi.purchaseOrderItemId) ?? 0) +
            (bi.baseQuantity || bi.quantity),
        );
      }

      const calculatedItems = await Promise.all(
        dto.items.map(async (item) => {
          const poItem = poItemMap.get(item.purchaseOrderItemId)!;
          const product = poItem.product;
          const unit = item.unit || poItem.unit || product.unit;
          const discountPct = item.discount ?? 0;
          const lineTotal = item.quantity * item.price * (1 - discountPct / 100);
          const taxRate = item.taxRate ?? 0;
          const taxAmount = lineTotal * (taxRate / 100);
          const factor = await getConversionFactor(
            this.prisma,
            poItem.productId,
            unit,
            product.name,
          );
          const baseQuantity = await resolveBaseQuantity(
            this.prisma,
            poItem.productId,
            unit,
            item.quantity,
            product.name,
          );

          const alreadyQty = alreadyBilled.get(item.purchaseOrderItemId) ?? 0;
          const remaining = (poItem.baseQuantity || poItem.quantity) - alreadyQty;
          if (baseQuantity > remaining) {
            throw new BadRequestException(
              `Qty untuk ${product.name} melebihi sisa yang belum ditagih. Sisa: ${remaining}, diminta: ${baseQuantity}`,
            );
          }

          return {
            purchaseOrderItemId: item.purchaseOrderItemId,
            productId: poItem.productId,
            unit,
            quantity: item.quantity,
            baseQuantity,
            basePrice: item.price / factor,
            baseUnit: product.unit,
            price: item.price,
            discount: discountPct,
            taxRate,
            taxAmount,
            expiryDate: new Date(item.expiryDate),
            batchNumber: item.batchNumber.trim(),
            total: lineTotal,
          };
        }),
      );

      const subtotal = calculatedItems.reduce((sum, i) => sum + i.total, 0);
      const totalItemTax = calculatedItems.reduce(
        (sum, i) => sum + i.taxAmount,
        0,
      );
      const grandTotal = subtotal + totalItemTax;

      const vendorBillNo = await generateDocNo({
        prisma: tx,
        docCode: 'VB',
        fieldName: 'vendorBillNo',
        tableName: 'vendor_bills',
        date: billDateFromPo,
      });

      const bill = await tx.vendorBill.create({
        data: {
          vendorBillNo,
          purchaseOrderId,
          vendorInvoiceNo: dto.vendorInvoiceNo,
          vendorId: purchaseOrder.vendorId,
          warehouseId: dto.warehouseId,
          status: VendorBillStatus.UNPAID,
          billDate: dto.billDate ? new Date(dto.billDate) : new Date(),
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
          subtotal,
          discount: 0,
          tax: totalItemTax,
          grandTotal,
          note: dto.note,
          createdById,
          items: {
            create: calculatedItems.map(
              ({ basePrice, baseUnit, ...item }) => item,
            ),
          },
        },
        include: {
          vendor: true,
          warehouse: true,
          createdBy: true,
          items: { include: { product: true } },
          purchaseOrder: { include: { items: { include: { product: true } } } },
        },
      });

      // Stok masuk per item faktur (dengan ED & batch)
      for (const item of calculatedItems) {
        const poItem = poItemMap.get(item.purchaseOrderItemId)!;
        await stockIn(tx, {
          productId: item.productId,
          warehouseId: dto.warehouseId,
          quantity: item.baseQuantity,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate,
          unit: item.baseUnit,
          price: item.basePrice,
          referenceNo: bill.vendorBillNo,
          note: `Penerimaan barang dari faktur vendor ${
            dto.vendorInvoiceNo || bill.vendorBillNo
          } (PO ${purchaseOrder.purchaseOrderNo}) - ${poItem.product.name}`,
          createdById,
        });
      }

      // Hitung ulang status PO: semua item full -> RECEIVED, masih ada sisa -> PARTIALLY_RECEIVED
      let allFull = true;
      for (const poItem of purchaseOrder.items) {
        const previously = alreadyBilled.get(poItem.id) ?? 0;
        const thisBill = calculatedItems
          .filter((i) => i.purchaseOrderItemId === poItem.id)
          .reduce((s, i) => s + i.baseQuantity, 0);
        const totalReceived = previously + thisBill;
        if (totalReceived < (poItem.baseQuantity || poItem.quantity)) {
          allFull = false;
        }
      }
      await tx.purchaseOrder.update({
        where: { id: purchaseOrderId },
        data: {
          status: allFull
            ? PurchaseOrderStatus.RECEIVED
            : PurchaseOrderStatus.PARTIALLY_RECEIVED,
        },
      });

      // Auto journal: Persediaan+PPN Masukan (D) vs Hutang Usaha (K) — di
      // DALAM transaksi ini (pakai `tx`), sama alasannya kayak di create().
      await this.accounting.journalVendorBillCreated(
        bill.id,
        bill.items.map((item) => ({
          subtotal: Number(item.total),      // DPP per item
          taxAmount: Number(item.taxAmount), // PPN per item
        })),
        {
          discount: Number(bill.discount),
          createdById,
          tx,
        }
      );

      return bill;
    });

    return {
      message: 'Faktur vendor berhasil dicatat dan stok barang masuk ke gudang',
      vendorBill,
    };
  }

  /**
   * "Tandai Lunas" — dulu ini cuma flip status ke PAID langsung tanpa bikin
   * VendorPayment maupun jurnal sama sekali (Utang Supplier tetap nangkring
   * di GL padahal bill ngaku lunas, dan begitu PAID, cancel() menolak
   * membatalkannya — jadi utangnya "hilang" dari laporan tanpa jejak, tanpa
   * ada uang yang beneran keluar). Sekarang didelegasikan ke
   * VendorPaymentsService.createFromVendorBill dengan amount kosong
   * (default: lunasi penuh sisa tagihan) — tetap satu klik, tapi beneran
   * bikin VendorPayment + jurnal Bank/Utang Supplier, dan ikut proteksi
   * race-condition yang sama.
   */
  async markPaid(id: string, createdById: string) {
    return this.vendorPayments.createFromVendorBill(id, {}, createdById);
  }

  async cancel(id: string, actingUser?: { id: string; name: string }) {
    const vendorBill = await this.findOne(id);

    if (
      vendorBill.status === VendorBillStatus.PAID ||
      vendorBill.status === VendorBillStatus.PARTIAL
    ) {
      throw new BadRequestException(
        'Vendor bill yang sudah menerima payment (PAID/PARTIAL) tidak bisa dibatalkan',
      );
    }

    if (vendorBill.status === VendorBillStatus.CANCELLED) {
      throw new BadRequestException('Vendor bill sudah berstatus CANCELLED');
    }

    const updatedVendorBill = await this.prisma.$transaction(async (tx) => {
      // Kembalikan stok yang masuk saat bill ini dibuat
      if (vendorBill.warehouseId) {
        for (const item of vendorBill.items) {
          await stockOut(tx, {
            productId: item.productId,
            warehouseId: vendorBill.warehouseId,
            quantity: item.baseQuantity || item.quantity,
            batchNumber: item.batchNumber,
            referenceNo: vendorBill.vendorBillNo,
            note: `Pengembalian stok karena vendor bill ${vendorBill.vendorBillNo} dibatalkan`,
            productName: item.product?.name,
          });
        }
      }

      const updated = await tx.vendorBill.update({
        where: {
          id,
        },
        data: {
          status: VendorBillStatus.CANCELLED,
        },
        include: {
          vendor: true,
          createdBy: true,
          purchaseOrder: {
            include: {
              items: {
                include: {
                  product: true,
                },
              },
            },
          },
        },
      });

      // Hitung ulang status PO kalau bill ini terkait PO
      if (vendorBill.purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({
          where: { id: vendorBill.purchaseOrderId },
          include: { items: true },
        });

        if (po) {
          const remainingBillItems = await tx.vendorBillItem.findMany({
            where: {
              purchaseOrderItemId: { in: po.items.map((i) => i.id) },
              vendorBill: { status: { not: VendorBillStatus.CANCELLED } },
            },
          });
          const receivedByItemId = new Map<string, number>();
          for (const bi of remainingBillItems) {
            if (!bi.purchaseOrderItemId) continue;
            receivedByItemId.set(
              bi.purchaseOrderItemId,
              (receivedByItemId.get(bi.purchaseOrderItemId) ?? 0) +
                (bi.baseQuantity || bi.quantity),
            );
          }

          let anyReceived = false;
          let allFull = true;
          for (const poItem of po.items) {
            const received = receivedByItemId.get(poItem.id) ?? 0;
            if (received > 0) anyReceived = true;
            if (received < (poItem.baseQuantity || poItem.quantity)) {
              allFull = false;
            }
          }

          const newStatus = allFull
            ? PurchaseOrderStatus.RECEIVED
            : anyReceived
              ? PurchaseOrderStatus.PARTIALLY_RECEIVED
              : PurchaseOrderStatus.ORDERED;

          await tx.purchaseOrder.update({
            where: { id: po.id },
            data: { status: newStatus },
          });
        }
      }

      // Balikin jurnal Persediaan/PPN Masukan vs Utang Supplier yang
      // kebentuk pas vendor bill dibuat — di DALAM transaksi ini (pakai
      // `tx`) supaya update status + reversal jurnal rollback bareng-bareng
      // kalau ada yang gagal, bukan lagi jalan setelah transaksi commit.
      await this.accounting.reverseJournalsByRef(
        'VENDOR_BILL',
        id,
        `Vendor bill ${vendorBill.vendorBillNo} dibatalkan`,
        actingUser?.id,
        tx,
      );

      await this.auditLog.log({
        entityType: 'VENDOR_BILL',
        entityId: id,
        action: 'CANCEL',
        userId: actingUser?.id,
        userName: actingUser?.name,
        summary: `Membatalkan vendor bill ${vendorBill.vendorBillNo} (total ${Number(vendorBill.grandTotal).toLocaleString('id-ID')}) — jurnal Persediaan/Utang dibalik, stok dikembalikan`,
        metadata: {
          vendorBillNo: vendorBill.vendorBillNo,
          grandTotal: Number(vendorBill.grandTotal),
          statusSebelum: vendorBill.status,
        },
        tx,
      });

      return updated;
    });

    return {
      message:
        'Vendor bill berhasil dibatalkan dan stok dikembalikan ke gudang',
      vendorBill: updatedVendorBill,
    };
  }
}
