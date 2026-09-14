import { Module } from '@nestjs/common';
import { VendorBillsController } from './vendor-bills.controller';
import { VendorBillsService } from './vendor-bills.service';
import { AccountingModule } from '../accounting/accounting.module';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';
import { VendorPaymentsModule } from '../vendor-payments/vendor-payments.module';
import { AuditLogModule } from '../audit-log/audit-log.module';

@Module({
  imports: [
    AccountingModule,
    PdfModule,
    CompanySettingsModule,
    VendorPaymentsModule,
    AuditLogModule,
  ],
  controllers: [VendorBillsController],
  providers: [VendorBillsService],
})
export class VendorBillsModule {}
