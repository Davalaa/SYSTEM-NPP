import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadPricelistDto } from './dto/upload-pricelist.dto';

const STORAGE_DIR = path.join(process.cwd(), '..', 'storage', 'pricelists');

const INCLUDE_PRICELIST = {
  vendor: { select: { id: true, code: true, name: true } },
  uploadedBy: { select: { id: true, name: true } },
  items: true,
};

// Kolom Excel yang diterima (case-insensitive, fleksibel)
const COL = {
  productName: ['Nama Produk', 'nama produk', 'nama_produk', 'Product Name'],
  komposisi:   ['Komposisi', 'komposisi', 'Composition'],
  kemasan:     ['Kemasan', 'kemasan', 'Packaging'],
  sediaan:     ['Sediaan', 'sediaan', 'Dosage Form'],
  hargaAwal:   ['Harga Awal', 'harga_awal', 'harga awal', 'Base Price'],
  hna:         ['HNA', 'hna'],
  hnaPpn:      ['HNA+PPN', 'hna+ppn', 'hna ppn', 'hna_ppn'],
  het:         ['HET', 'het'],
};

function pickCol(row: Record<string, any>, keys: string[]): any {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== '') return row[k];
  }
  return null;
}

function toDecimal(val: any): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(String(val).replace(/[^0-9.-]/g, ''));
  return isNaN(n) ? null : n;
}

@Injectable()
export class VendorPricelistsService {
  constructor(private readonly prisma: PrismaService) {}

  async upload(
    dto: UploadPricelistDto,
    file: Express.Multer.File,
    uploadedById: string,
  ) {
    const vendor = await this.prisma.vendor.findUnique({ where: { id: dto.vendorId } });
    if (!vendor) throw new NotFoundException('Vendor tidak ditemukan');

    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.xlsx', '.xls', '.pdf'];
    if (!allowed.includes(ext))
      throw new BadRequestException('Format file harus .xlsx, .xls, atau .pdf');

    if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });

    const savedFileName = `${Date.now()}-${vendor.code}${ext}`;
    const savedPath = path.join(STORAGE_DIR, savedFileName);
    fs.writeFileSync(savedPath, file.buffer);

    const items = ext === '.pdf' ? [] : this.parseExcel(file.buffer);

    const pricelist = await this.prisma.vendorPricelist.create({
      data: {
        vendorId: dto.vendorId,
        fileName: file.originalname,
        filePath: savedFileName,
        fileType: ext.replace('.', '').toUpperCase(),
        note: dto.note,
        uploadedById,
        items: { create: items },
      },
      include: INCLUDE_PRICELIST,
    });

    return {
      message:
        ext === '.pdf'
          ? 'File PDF berhasil diupload sebagai referensi'
          : `Pricelist berhasil diupload: ${items.length} item ditemukan`,
      pricelist,
    };
  }

  private parseExcel(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (rows.length === 0)
      throw new BadRequestException('File Excel kosong atau tidak memiliki data');

    const items = rows
      .filter((row) => {
        const name = pickCol(row, COL.productName);
        return name && String(name).trim() !== '';
      })
      .map((row) => ({
        productName: String(pickCol(row, COL.productName) ?? '').trim(),
        komposisi:   pickCol(row, COL.komposisi) ? String(pickCol(row, COL.komposisi)).trim() : null,
        kemasan:     pickCol(row, COL.kemasan)   ? String(pickCol(row, COL.kemasan)).trim()   : null,
        sediaan:     pickCol(row, COL.sediaan)   ? String(pickCol(row, COL.sediaan)).trim()   : null,
        hargaAwal:   toDecimal(pickCol(row, COL.hargaAwal)),
        hna:         toDecimal(pickCol(row, COL.hna)),
        hnaPpn:      toDecimal(pickCol(row, COL.hnaPpn)),
        het:         toDecimal(pickCol(row, COL.het)),
      }));

    if (items.length === 0)
      throw new BadRequestException(
        'Tidak ada data valid. Pastikan kolom: Nama Produk, Komposisi, Kemasan, Sediaan, Harga Awal, HNA, HNA+PPN, HET',
      );

    return items;
  }

  async findAll(vendorId?: string) {
    return this.prisma.vendorPricelist.findMany({
      where: vendorId ? { vendorId } : undefined,
      orderBy: { uploadedAt: 'desc' },
      include: {
        vendor: { select: { id: true, code: true, name: true } },
        uploadedBy: { select: { id: true, name: true } },
        _count: { select: { items: true } },
      },
    });
  }

  async findOne(id: string) {
    const pricelist = await this.prisma.vendorPricelist.findUnique({
      where: { id },
      include: INCLUDE_PRICELIST,
    });
    if (!pricelist) throw new NotFoundException('Pricelist tidak ditemukan');
    return pricelist;
  }

  async findByVendor(vendorId: string) {
    const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId } });
    if (!vendor) throw new NotFoundException('Vendor tidak ditemukan');
    return this.findAll(vendorId);
  }

  async remove(id: string) {
    const pricelist = await this.findOne(id);
    const filePath = path.join(STORAGE_DIR, pricelist.filePath);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    await this.prisma.vendorPricelist.delete({ where: { id } });
    return { message: 'Pricelist berhasil dihapus' };
  }

  async compare(search: string) {
    if (!search || search.trim().length < 2)
      throw new BadRequestException('Keyword pencarian minimal 2 karakter');

    const items = await this.prisma.vendorPricelistItem.findMany({
      where: {
        OR: [
          { productName: { contains: search } },
          { komposisi: { contains: search } },
          { sediaan: { contains: search } },
        ],
      },
      include: {
        pricelist: {
          include: {
            vendor: { select: { id: true, code: true, name: true } },
          },
        },
      },
      orderBy: { hna: 'asc' },
    });

    // Group by productName (normalized)
    const grouped: Record<string, {
      productName: string;
      komposisi: string | null;
      kemasan: string | null;
      sediaan: string | null;
      vendors: {
        vendorId: string;
        vendorCode: string;
        vendorName: string;
        hargaAwal: number | null;
        hna: number | null;
        hnaPpn: number | null;
        het: number | null;
        pricelistId: string;
        uploadedAt: Date;
      }[];
    }> = {};

    for (const item of items) {
      const key = item.productName.toLowerCase().trim();
      if (!grouped[key]) {
        grouped[key] = {
          productName: item.productName,
          komposisi: item.komposisi,
          kemasan: item.kemasan,
          sediaan: item.sediaan,
          vendors: [],
        };
      }
      grouped[key].vendors.push({
        vendorId: item.pricelist.vendor.id,
        vendorCode: item.pricelist.vendor.code,
        vendorName: item.pricelist.vendor.name,
        hargaAwal: item.hargaAwal ? Number(item.hargaAwal) : null,
        hna:       item.hna       ? Number(item.hna)       : null,
        hnaPpn:    item.hnaPpn    ? Number(item.hnaPpn)    : null,
        het:       item.het       ? Number(item.het)        : null,
        pricelistId: item.pricelistId,
        uploadedAt: item.pricelist.uploadedAt,
      });
    }

    return Object.values(grouped);
  }

  downloadTemplate() {
    const templateData = [
      {
        'Nama Produk': 'Amoxicillin 500mg',
        'Komposisi':   'Amoxicillin trihydrate setara amoxicillin 500mg',
        'Kemasan':     'Box/100 Kapsul',
        'Sediaan':     'Kapsul',
        'Harga Awal':  75000,
        'HNA':         82500,
        'HNA+PPN':     91575,
        'HET':         105000,
      },
      {
        'Nama Produk': 'Paracetamol 500mg',
        'Komposisi':   'Paracetamol 500mg',
        'Kemasan':     'Strip/10 Tablet',
        'Sediaan':     'Tablet',
        'Harga Awal':  8000,
        'HNA':         9000,
        'HNA+PPN':     9990,
        'HET':         12000,
      },
      {
        'Nama Produk': 'Omeprazole 20mg',
        'Komposisi':   'Omeprazole 20mg',
        'Kemasan':     'Box/30 Kapsul',
        'Sediaan':     'Kapsul',
        'Harga Awal':  35000,
        'HNA':         38500,
        'HNA+PPN':     42735,
        'HET':         55000,
      },
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pricelist');

    ws['!cols'] = [
      { wch: 25 }, // Nama Produk
      { wch: 45 }, // Komposisi
      { wch: 18 }, // Kemasan
      { wch: 12 }, // Sediaan
      { wch: 14 }, // Harga Awal
      { wch: 14 }, // HNA
      { wch: 14 }, // HNA+PPN
      { wch: 14 }, // HET
    ];

    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  }
}
