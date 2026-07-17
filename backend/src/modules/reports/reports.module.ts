import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';
import { OpeningBalanceModule } from '../opening-balance/opening-balance.module';
import { OpeningBalanceItemsModule } from '../opening-balance-items/opening-balance-items.module';
import { AccountingModule } from '../accounting/accounting.module';

@Module({
  imports: [PdfModule, CompanySettingsModule, OpeningBalanceModule, OpeningBalanceItemsModule, AccountingModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
