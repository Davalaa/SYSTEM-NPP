import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateCompanySettingDto } from './dto/update-company-setting.dto';

const DEFAULT_SETTING = {
  companyName: 'PT. NUSA PHARMA PERSADA',
  address: 'Bekasi, Jawa Barat',
  phone: '(021) 0000-0000',
  email: 'info@nusapharmapersada.co.id',
  npwp: '01.234.567.8-051.000',
  licenseNumbers: 'NIB: 1234567890123',
  bankName: null as string | null,
  bankAccountName: null as string | null,
  bankAccountNo: null as string | null,
};

@Injectable()
export class CompanySettingsService {
  constructor(private readonly prisma: PrismaService) {}

  // Singleton: selalu kembalikan satu baris, buat default kalau belum ada
  async get() {
    const existing = await this.prisma.companySetting.findFirst();
    if (existing) return existing;
    return this.prisma.companySetting.create({ data: DEFAULT_SETTING });
  }

  async update(dto: UpdateCompanySettingDto) {
    const setting = await this.get();
    return this.prisma.companySetting.update({
      where: { id: setting.id },
      data: dto,
    });
  }

  async uploadLogo(file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File logo wajib diupload');
    }

    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      throw new BadRequestException('Logo harus berupa PNG, JPG, atau WebP');
    }

    if (file.size > 1024 * 1024) {
      throw new BadRequestException('Ukuran logo maksimal 1 MB');
    }

    const logoBase64 = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

    const setting = await this.get();
    return this.prisma.companySetting.update({
      where: { id: setting.id },
      data: { logoBase64 },
    });
  }
}
