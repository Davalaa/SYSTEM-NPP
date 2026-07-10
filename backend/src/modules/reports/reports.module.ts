import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';
import { OpeningBalanceModule } from '../opening-balance/opening-balance.module';

@Module({
  imports: [PdfModule, CompanySettingsModule, OpeningBalanceModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
