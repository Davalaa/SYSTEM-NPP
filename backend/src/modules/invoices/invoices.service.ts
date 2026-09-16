import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, Prisma, SalesOrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { PaymentsService } from '../payments/payments.service';
import { stockIn, stockOut } from '../inventory/stock.helper';
import { CreateInvoiceFromSalesOrderDto } from './dto/create-invoice-from-sales-order.dto';
import { CloseWithAdjustmentDto } from './dto/close-with-adjustment.dto';
import { generateDocNo } from '../../common/doc-number.helper';
import { AuditLogService } from '../audit-log/audit-log.service';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
    private readonly payments: PaymentsService,
    private readonly auditLog: AuditLogService,
  ) {}

  async findAll() {
    return this.prisma.invoice.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        customer: true,
        createdBy: true,
        payments: true,
        items: {
          include: {
            product: true,
          },
        },
        salesOrder: {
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
    const invoice = await this.prisma.invoice.findUnique({
      where: {
        id,
      },
      include: {
        customer: true,
        createdBy: true,
        payments: true,
        items: {
          include: {
            product: true,
          },
        },
        salesOrder: {
          include: {
            customer: true,
            sales: true,
            items: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice tidak ditemukan');
    }

    return invoice;
  }

  async createFromSalesOrder(
    salesOrderId: string,
    dto: CreateInvoiceFromSalesOrderDto,
    createdById: string,
  ) {
    const salesOrder = await this.prisma.salesOrder.findUnique({
      where: {
        id: salesOrderId,
      },
      include: {
        customer: true,
        createdBy: true,
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!salesOrder) {
      throw new NotFoundException('Sales order tidak ditemukan');
    }

    if (salesOrder.status !== SalesOrderStatus.CONFIRMED) {
      throw new BadRequestException(
        'Invoice hanya bisa dibuat dari sales order yang sudah CONFIRMED',
      );
    }

    if (!salesOrder.items || salesOrder.items.length === 0) {
      throw new BadRequestException('Sales order tidak memiliki item');
    }

    const existingInvoice = await this.prisma.invoice.findFirst({
      where: {
        salesOrderId,
      },
    });

    if (existingInvoice) {
      throw new BadRequestException(
        'Sales order ini sudah pernah dibuatkan invoice',
      );
    }

    if (!salesOrder.warehouseId) {
      throw new BadRequestException(
        'Sales order belum memiliki gudang. Konfirmasi ulang sales order dengan memilih gudang.',
      );
    }

    // Format: {seq}/JL/{MMYY} — contoh: 0169/JL/0726
    // Kode 'JL' = Jual (invoice penjualan), urut reset setiap bulan.
    const invoiceDate = dto.invoiceDate ? new Date(dto.invoiceDate) : new Date();
    const shippingCost = dto.shippingCost ?? 0;
    const grandTotal = Number(salesOrder.grandTotal) + shippingCost;

    // Stok berkurang saat invoice terbit (barang dikirim), per batch
    // sesuai item sales order. HPP riil ditangkap dari batch yang benar-benar
    // dipotong, dipakai untuk laporan margin.
    //
    // generateDocNo dipanggil di DALAM transaksi (menggunakan tx, bukan
    // this.prisma) supaya count() dan create() berjalan atomik — mencegah
    // race condition yang menghasilkan nomor duplikat saat dua request
    // datang bersamaan (Prisma P2002 unique constraint).
    let invoice;
    try {
      ({ invoice } = await this.prisma.$transaction(
        async (tx) => {
          // Generate nomor invoice di dalam transaksi untuk menghindari race condition
          const invoiceNo = await generateDocNo({
            prisma: tx,
            docCode: 'JL',
            fieldName: 'invoiceNo',
            tableName: 'invoices',
            date: invoiceDate,
          });
          const itemCosts: number[] = [];

          for (const item of salesOrder.items) {
            const { totalCost } = await stockOut(tx, {
              productId: item.productId,
              warehouseId: salesOrder.warehouseId!,
              quantity: item.baseQuantity || item.quantity,
              batchNumber: item.batchNumber,
              referenceNo: invoiceNo,
              note: `Pengiriman barang untuk invoice ${invoiceNo} (SO ${salesOrder.salesOrderNo})`,
              createdById,
              productName: item.product?.name,
              fallbackUnitCost: Number(item.product?.purchasePrice ?? 0),
            });
            itemCosts.push(totalCost);
          }

          const totalCogs = itemCosts.reduce((sum, c) => sum + c, 0);

          const created = await tx.invoice.create({
            data: {
              invoiceNo,
              salesOrderId,
              customerId: salesOrder.customerId,
              recipientName: dto.recipientName,
              subject: dto.subject,
              status: InvoiceStatus.UNPAID,
              invoiceDate: dto.invoiceDate
                ? new Date(dto.invoiceDate)
                : undefined,
              dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
              subtotal: salesOrder.subtotal,
              discount: salesOrder.discount,
              tax: salesOrder.tax,
              shippingCost,
              cogsAmount: totalCogs,
              grandTotal,
              note: dto.note,
              introText: dto.introText,
              paymentConditions: dto.paymentConditions,
              createdById,
              items: {
                create: salesOrder.items.map((item, idx) => {
                  const qty = item.baseQuantity || item.quantity;
                  return {
                    productId: item.productId,
                    unit: item.unit,
                    quantity: item.quantity,
                    baseQuantity: qty,
                    price: item.price,
                    costPrice: qty > 0 ? itemCosts[idx] / qty : 0,
                    discount: item.discount,
                    taxRate: item.taxRate,
                    taxAmount: item.taxAmount,
                    expiryDate: item.expiryDate,
                    batchNumber: item.batchNumber,
                    total: item.total,
                  };
                }),
              },
            },
            include: {
              customer: true,
              createdBy: true,
              items: {
                include: {
                  product: true,
                },
              },
              salesOrder: {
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

          // Auto journal: Piutang Usaha (D) vs Pendapatan Penjualan+Hutang PPN Keluaran (K)
          // Channel-aware: REGULER→ongkir ke 61040000, INAPROC→ongkir ke 70900000
          //
          // item.total sudah DPP murni (qty*harga*(1-disc%), lihat buildItems() di
          // SalesOrdersService) — BUKAN tax-inclusive, jadi tidak boleh dikurangi
          // taxAmount lagi di sini (dulu ada bug "total - taxAmount" yang bikin
          // Piutang/Pendapatan Penjualan understate persis sebesar PPN-nya).
          //
          // Dipanggil DI DALAM transaksi ini (pakai `tx`, bukan setelah commit)
          // supaya kalau ada langkah lain gagal, invoice+stok+jurnal rollback
          // bareng-bareng — sebelumnya jurnal ini baru jalan SETELAH transaksi
          // commit, jadi invoice/stok bisa "berhasil" walau jurnalnya gagal.
          const afterDiscountGlobal = Number(created.subtotal) - Number(created.discount);
          const globalTax = afterDiscountGlobal * (Number(created.tax) / 100);
          await this.accounting.journalInvoiceCreated(
            created.id,
            created.items.map((item) => ({
              subtotal: Number(item.total),
              taxAmount: Number(item.taxAmount),
            })),
            {
              channel: salesOrder.channel,
              shippingCost: Number(created.shippingCost),
              discount: Number(created.discount),
              globalTax,
              createdById,
              tx,
            },
          );

          // Auto journal: HPP (D) vs Persediaan (K)
          await this.accounting.journalCogsRecognized(
            created.id,
            totalCogs,
            createdById,
            tx,
          );

          return { invoice: created, cogsAmount: totalCogs };
        },
        // Serializable memastikan COUNT dan CREATE berjalan atomik —
        // dua request bersamaan tidak akan menghasilkan invoiceNo yang sama.
        { isolationLevel: 'Serializable' },
      ));
    } catch (err) {
      // Backstop kalau race lolos dari pengecekan existingInvoice di atas
      // (dua klik "Buat Invoice" nyaris bersamaan) — constraint @unique di
      // schema.salesOrderId yang benar-benar mencegahnya, ini cuma
      // menerjemahkan error mentahnya (P2002) jadi pesan yang jelas.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new BadRequestException(
          'Sales order ini sudah pernah dibuatkan invoice',
        );
      }
      throw err;
    }

    return {
      message:
        'Invoice berhasil dibuat dari sales order dan stok barang keluar dari gudang',
      invoice,
    };
  }

  /**
   * "Tandai Lunas" — dulu ini cuma flip status ke PAID langsung tanpa bikin
   * Payment maupun jurnal sama sekali (Piutang tetap nangkring di GL padahal
   * invoice ngaku lunas, dan begitu PAID, cancel() menolak membatalkannya —
   * jadi piutangnya nyangkut permanen, gak kelihatan, gak bisa dikoreksi
   * lewat UI). Sekarang didelegasikan ke PaymentsService.createFromInvoice
   * dengan amount kosong (default: lunasi penuh sisa tagihan) — supaya tetap
   * satu klik dari sisi user, tapi beneran bikin Payment + jurnal Bank/
   * Piutang, dan ikut proteksi race-condition yang sama.
   */
  async markPaid(id: string, createdById: string) {
    return this.payments.createFromInvoice(id, {}, createdById);
  }

  async cancel(id: string, actingUser?: { id: string; name: string }) {
    const invoice = await this.findOne(id);

    if (
      invoice.status === InvoiceStatus.PAID ||
      invoice.status === InvoiceStatus.PARTIAL
    ) {
      throw new BadRequestException(
        'Invoice yang sudah menerima payment (PAID/PARTIAL) tidak bisa dibatalkan',
      );
    }

    if (invoice.status === InvoiceStatus.CANCELLED) {
      throw new BadRequestException('Invoice sudah berstatus CANCELLED');
    }

    const salesOrder = await this.prisma.salesOrder.findUnique({
      where: { id: invoice.salesOrderId },
    });

    const updatedInvoice = await this.prisma.$transaction(async (tx) => {
      // Kembalikan stok yang sudah dipotong saat invoice terbit
      if (salesOrder?.warehouseId) {
        for (const item of invoice.items) {
          await stockIn(tx, {
            productId: item.productId,
            warehouseId: salesOrder.warehouseId,
            quantity: item.baseQuantity || item.quantity,
            batchNumber: item.batchNumber,
            expiryDate: item.expiryDate,
            unit: item.product?.unit,
            referenceNo: invoice.invoiceNo,
            note: `Pengembalian stok karena invoice ${invoice.invoiceNo} dibatalkan`,
          });
        }
      }

      const updated = await tx.invoice.update({
        where: {
          id,
        },
        data: {
          status: InvoiceStatus.CANCELLED,
        },
        include: {
          customer: true,
          createdBy: true,
          items: {
            include: {
              product: true,
            },
          },
          salesOrder: {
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

      // Balikin jurnal Pendapatan + HPP yang kebentuk pas invoice terbit —
      // di DALAM transaksi ini (pakai `tx`) supaya update status + reversal
      // jurnal rollback bareng-bareng kalau ada yang gagal.
      await this.accounting.reverseJournalsByRef(
        'INVOICE',
        id,
        `Invoice ${invoice.invoiceNo} dibatalkan`,
        actingUser?.id,
        tx,
      );

      await this.auditLog.log({
        entityType: 'INVOICE',
        entityId: id,
        action: 'CANCEL',
        userId: actingUser?.id,
        userName: actingUser?.name,
        summary: `Membatalkan invoice ${invoice.invoiceNo} (total ${Number(invoice.grandTotal).toLocaleString('id-ID')}) — jurnal Pendapatan/HPP dibalik, stok dikembalikan`,
        metadata: {
          invoiceNo: invoice.invoiceNo,
          grandTotal: Number(invoice.grandTotal),
          statusSebelum: invoice.status,
        },
        tx,
      });

      return updated;
    });

    return {
      message: 'Invoice berhasil dibatalkan dan stok dikembalikan ke gudang',
      invoice: updatedInvoice,
    };
  }

  /**
   * Update Nomor Seri Faktur Pajak (NSFP) dan tanggal faktur pajak.
   * Dipanggil terpisah dari create karena NSFP resmi diterbitkan di e-Faktur
   * DJP setelah invoice dibuat — bukan saat awal entry transaksi.
   */
  async updateNsfp(
    id: string,
    nsfp: string | null,
    nsfpDate: string | null,
  ) {
    await this.findOne(id); // Validasi invoice ada

    const updated = await this.prisma.invoice.update({
      where: { id },
      data: {
        nsfp: nsfp || null,
        nsfpDate: nsfpDate ? new Date(nsfpDate) : null,
      },
    });

    return {
      message: 'NSFP berhasil diperbarui',
      invoice: updated,
    };
  }

  /**
   * Tutup invoice dengan penyesuaian (Close with Adjustment).
   * Digunakan untuk menangani selisih kurang/lebih bayar (misal karena biaya admin bank).
   */
  async closeWithAdjustment(
    id: string,
    dto: CloseWithAdjustmentDto,
    createdById: string,
  ) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { payments: true },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice tidak ditemukan');
    }

    if (
      invoice.status !== InvoiceStatus.PARTIAL &&
      invoice.status !== InvoiceStatus.UNPAID
    ) {
      throw new BadRequestException(
        'Hanya invoice dengan status UNPAID atau PARTIAL yang dapat ditutup dengan penyesuaian',
      );
    }

    const paidSoFar = invoice.payments.reduce(
      (sum, p) => sum + Number(p.amount),
      0,
    );
    const outstanding = Number(invoice.grandTotal) - paidSoFar;

    if (outstanding === 0) {
      throw new BadRequestException('Invoice ini sudah lunas (tidak ada selisih)');
    }

    // Penutupan proyek pemerintah (PPN dipungut + PPh dipotong bendahara) —
    // kalau salah satu field-nya diisi, ketiganya wajib diisi dan totalnya
    // harus pas sama dengan sisa tagihan.
    const isGovernmentProject =
      dto.pphArticle !== undefined ||
      dto.ppnWithheldAmount !== undefined ||
      dto.pphWithheldAmount !== undefined;

    let adjustmentNote = dto.adjustmentNote;

    if (isGovernmentProject) {
      if (
        !dto.pphArticle ||
        dto.ppnWithheldAmount === undefined ||
        dto.pphWithheldAmount === undefined
      ) {
        throw new BadRequestException(
          'Untuk penutupan proyek pemerintah, pphArticle, ppnWithheldAmount, dan pphWithheldAmount wajib diisi semua',
        );
      }

      const taxTotal = dto.ppnWithheldAmount + dto.pphWithheldAmount;
      if (Math.abs(taxTotal - Math.abs(outstanding)) > 0.01) {
        throw new BadRequestException(
          `Total PPN dipungut + PPh dipotong (${taxTotal}) harus sama dengan sisa tagihan (${Math.abs(outstanding)})`,
        );
      }

      const pphLabel =
        dto.pphArticle === 'PPH22'
          ? 'PPh Pasal 22'
          : dto.pphArticle === 'PPH23'
            ? 'PPh Pasal 23'
            : 'PPh Pasal 4(2) (final)';
      const buktiParts = [
        dto.buktiPungutNo ? `Bukti Pungut PPN No. ${dto.buktiPungutNo}` : null,
        dto.buktiPotongNo ? `Bukti Potong PPh No. ${dto.buktiPotongNo}` : null,
      ]
        .filter(Boolean)
        .join(', ');
      adjustmentNote = [
        dto.adjustmentNote,
        `[Proyek Pemerintah] PPN dipungut: ${dto.ppnWithheldAmount}, ${pphLabel} dipotong: ${dto.pphWithheldAmount}`,
        buktiParts,
      ]
        .filter(Boolean)
        .join(' — ');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // 1. Update status invoice
      const updatedInvoice = await tx.invoice.update({
        where: { id },
        data: {
          status: InvoiceStatus.CLOSED_WITH_ADJUSTMENT,
          adjustmentNote,
          closedByUserId: createdById,
          closedAt: new Date(),
        },
        include: {
          customer: true,
        },
      });

      // 2. Buat jurnal penyesuaian
      if (isGovernmentProject) {
        await this.accounting.journalCloseGovernmentProject(
          id,
          dto.ppnWithheldAmount!,
          dto.pphArticle!,
          dto.pphWithheldAmount!,
          createdById,
        );
      } else {
        await this.accounting.journalCloseWithAdjustment(
          id,
          outstanding,
          createdById,
        );
      }

      return updatedInvoice;
    });

    return {
      message: 'Invoice berhasil ditutup dengan penyesuaian',
      invoice: updated,
    };
  }
}
