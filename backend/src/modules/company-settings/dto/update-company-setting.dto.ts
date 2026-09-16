import { IsDateString, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateCompanySettingDto {
  @IsOptional()
  @IsString()
  companyName?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  npwp?: string;

  @IsOptional()
  @IsString()
  licenseNumbers?: string;

  @IsOptional()
  @IsString()
  idak?: string;

  @IsOptional()
  @IsString()
  cdob?: string;

  @IsOptional()
  @IsString()
  bankName?: string;

  @IsOptional()
  @IsString()
  bankAccountName?: string;

  @IsOptional()
  @IsString()
  bankAccountNo?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  signatoryName?: string;

  @IsOptional()
  @IsString()
  signatoryTitle?: string;

  @IsOptional()
  @IsString()
  sphSignatoryName?: string;

  @IsOptional()
  @IsString()
  sphSignatoryTitle?: string;

  @IsOptional()
  @IsString()
  logoBase64?: string;

  @IsOptional()
  @IsString()
  stampBase64?: string;

  @IsOptional()
  @IsString()
  signatureSphBase64?: string;

  @IsOptional()
  @IsString()
  signatureInvoiceBase64?: string;

  // ── Tarif PPN Default ──────────────────────────────────────────────────────
  // Nilai dalam persen (mis. 11 untuk 11%). Minimal 0.
  // Perubahan ini berlaku untuk produk baru yang dibuat setelahnya —
  // tidak otomatis mengubah tarif produk lama yang sudah ada.
  @IsOptional()
  @IsNumber()
  @Min(0)
  defaultVatRate?: number;

  // Tanggal mulai berlaku tarif baru (opsional, untuk audit trail).
  // Format ISO 8601 string, mis. "2025-01-01T00:00:00.000Z".
  @IsOptional()
  @IsDateString()
  vatEffectiveDate?: string;
}
