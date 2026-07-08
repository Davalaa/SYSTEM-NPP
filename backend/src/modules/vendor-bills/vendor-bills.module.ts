import { Module } from '@nestjs/common';
import { VendorBillsController } from './vendor-bills.controller';
import { VendorBillsService } from './vendor-bills.service';
import { AccountingModule } from '../accounting/accounting.module';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';

@Module({
  imports: [AccountingModule, PdfModule, CompanySettingsModule],
  controllers: [VendorBillsController],
  providers: [VendorBillsService],
})
export class VendorBillsModule {}
