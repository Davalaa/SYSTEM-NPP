import { IsDateString, IsOptional, IsString } from 'class-validator';

// Bukti/referensi bahwa Surat Pesanan OOT/Prekursor dari CUSTOMER sudah
// diterima — arah kebalikan dari OotOrder (yang NPP kirim ke vendor). Tidak
// ada daftar item di sini karena barang/qty yang dipesan sudah tercatat di
// SalesOrderItem lewat salesOrderId; surat ini murni catatan kepatuhan.
export class CreateIncomingOotLetterDto {
  @IsString()
  customerId: string;

  @IsString()
  letterNo: string;

  @IsDateString()
  letterDate: string;

  @IsOptional()
  @IsString()
  docTitle?: string;

  @IsOptional()
  @IsString()
  salesOrderId?: string;

  @IsOptional()
  @IsString()
  attachmentUrl?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
