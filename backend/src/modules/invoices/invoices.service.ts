import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, SalesOrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';
import { stockIn, stockOut } from '../inventory/stock.helper';
import { CreateInvoiceFromSalesOrderDto } from './dto/create-invoice-from-sales-order.dto';
import { CloseWithAdjustmentDto } from './dto/close-with-adjustment.dto';
import { generateDocNo } from '../../common/doc-number.helper';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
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
    const { invoice, cogsAmount } = await this.prisma.$transaction(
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

        return { invoice: created, cogsAmount: totalCogs };
      },
      // Serializable memastikan COUNT dan CREATE berjalan atomik —
      // dua request bersamaan tidak akan menghasilkan invoiceNo yang sama.
      { isolationLevel: 'Serializable' },
    );


    // Auto journal: Piutang Usaha (D) vs Pendapatan Penjualan+Hutang PPN Keluaran (K)
    // Channel-aware: REGULER→ongkir ke 61040000, INAPROC→ongkir ke 70900000
    //
    // item.total sudah DPP murni (qty*harga*(1-disc%), lihat buildItems() di
    // SalesOrdersService) — BUKAN tax-inclusive, jadi tidak boleh dikurangi
    // taxAmount lagi di sini (dulu ada bug "total - taxAmount" yang bikin
    // Piutang/Pendapatan Penjualan understate persis sebesar PPN-nya).
    const afterDiscountGlobal = Number(invoice.subtotal) - Number(invoice.discount);
    const globalTax = afterDiscountGlobal * (Number(invoice.tax) / 100);
    await this.accounting.journalInvoiceCreated(
      invoice.id,
      invoice.items.map((item) => ({
        subtotal: Number(item.total),
        taxAmount: Number(item.taxAmount),
      })),
      {
        channel: salesOrder.channel,
        shippingCost: Number(invoice.shippingCost),
        discount: Number(invoice.discount),
        globalTax,
        createdById,
      },
    );


    // Auto journal: HPP (D) vs Persediaan (K)
    await this.accounting.journalCogsRecognized(
      invoice.id,
      cogsAmount,
      createdById,
    );

    return {
      message:
        'Invoice berhasil dibuat dari sales order dan stok barang keluar dari gudang',
      invoice,
    };
  }

  async markPaid(id: string) {
    const invoice = await this.findOne(id);

    if (invoice.status !== InvoiceStatus.UNPAID) {
      throw new BadRequestException(
        'Hanya invoice dengan status UNPAID yang bisa ditandai PAID',
      );
    }

    const updatedInvoice = await this.prisma.invoice.update({
      where: {
        id,
      },
      data: {
        status: InvoiceStatus.PAID,
        paidAt: new Date(),
      },
      include: {
        customer: true,
        createdBy: true,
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

    return {
      message: 'Invoice berhasil ditandai sebagai PAID',
      invoice: updatedInvoice,
    };
  }

  async cancel(id: string) {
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

      return tx.invoice.update({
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
