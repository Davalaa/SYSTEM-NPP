import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { VendorsService } from './vendors.service';
import { VendorsController } from './vendors.controller';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';

@Module({
  imports: [PrismaModule, PdfModule, CompanySettingsModule],
  controllers: [VendorsController],
  providers: [VendorsService],
})
export class VendorsModule {}
