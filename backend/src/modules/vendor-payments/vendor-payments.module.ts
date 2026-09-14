import { Module } from '@nestjs/common';
import { VendorPaymentsController } from './vendor-payments.controller';
import { VendorPaymentsService } from './vendor-payments.service';
import { AccountingModule } from '../accounting/accounting.module';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';

@Module({
  imports: [AccountingModule, PdfModule, CompanySettingsModule],
  controllers: [VendorPaymentsController],
  providers: [VendorPaymentsService],
  exports: [VendorPaymentsService],
})
export class VendorPaymentsModule {}
