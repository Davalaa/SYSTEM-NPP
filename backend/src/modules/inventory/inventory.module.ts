import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';

@Module({
  imports: [PrismaModule, PdfModule, CompanySettingsModule],
  controllers: [InventoryController],
  providers: [InventoryService],
})
export class InventoryModule {}
