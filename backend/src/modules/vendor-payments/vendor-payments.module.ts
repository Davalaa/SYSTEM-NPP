import { Module } from '@nestjs/common';
import { VendorPaymentsController } from './vendor-payments.controller';
import { VendorPaymentsService } from './vendor-payments.service';
import { AccountingModule } from '../accounting/accounting.module';

@Module({
  imports: [AccountingModule],
  controllers: [VendorPaymentsController],
  providers: [VendorPaymentsService],
})
export class VendorPaymentsModule {}
