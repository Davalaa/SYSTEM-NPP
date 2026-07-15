import { Module } from '@nestjs/common';
import { AccountingService } from './accounting.service';
import { AccountingController } from './accounting.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';
import { OpeningBalanceModule } from '../opening-balance/opening-balance.module';
import { OpeningBalanceItemsModule } from '../opening-balance-items/opening-balance-items.module';

@Module({
  imports: [PrismaModule, PdfModule, CompanySettingsModule, OpeningBalanceModule, OpeningBalanceItemsModule],
  controllers: [AccountingController],
  providers: [AccountingService],
  exports: [AccountingService],
})
export class AccountingModule {}
