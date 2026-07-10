import { Module } from '@nestjs/common';
import { OotOrdersController } from './oot-orders.controller';
import { OotOrdersService } from './oot-orders.service';
import { PdfModule } from '../pdf/pdf.module';
import { CompanySettingsModule } from '../company-settings/company-settings.module';

@Module({
  imports: [PdfModule, CompanySettingsModule],
  controllers: [OotOrdersController],
  providers: [OotOrdersService],
})
export class OotOrdersModule {}
