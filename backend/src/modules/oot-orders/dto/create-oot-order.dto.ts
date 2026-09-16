import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class OotOrderItemDto {
  // Opsional: kalau diisi, item ini terhubung ke master Product. Field text
  // di bawah tetap dipakai sebagai snapshot (boleh beda dari data Product
  // saat ini, sama seperti SalesOrderItem/InvoiceItem snapshot harga).
  @IsOptional()
  @IsString()
  productId?: string;

  @IsString()
  namaObat: string;

  @IsString()
  zatAktif: string;

  @IsString()
  bentukSediaan: string;

  @IsString()
  kekuatan: string;

  @IsInt()
  @Min(1)
  jumlah: number;
}

// Surat Pesanan Obat Mengandung Obat-Obat Tertentu (OOT), Prekursor, dan
// surat sejenis lain — modul terpisah dari Purchase Order biasa. Item bisa
// dipilih dari master Product (auto-fill) atau tetap diketik manual.
// docCode/docTitle bisa diganti supaya satu form ini bisa dipakai untuk
// jenis surat lain (mis. Prekursor), bukan cuma OOT.
export class CreateOotOrderDto {
  @IsString()
  vendorId: string;

  @IsOptional()
  @IsDateString()
  letterDate?: string;

  @IsOptional()
  @IsString()
  docCode?: string;

  @IsOptional()
  @IsString()
  docTitle?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  introText?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OotOrderItemDto)
  items: OotOrderItemDto[];
}
