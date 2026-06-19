import { Module } from '@nestjs/common';
<<<<<<< HEAD
=======
import { PrismaModule } from '../../prisma/prisma.module';
>>>>>>> e6d33d8 (add new files and folders)
import { VendorPaymentsController } from './vendor-payments.controller';
import { VendorPaymentsService } from './vendor-payments.service';

@Module({
<<<<<<< HEAD
  controllers: [VendorPaymentsController],
  providers: [VendorPaymentsService],
=======
  imports: [PrismaModule],
  controllers: [VendorPaymentsController],
  providers: [VendorPaymentsService],
  exports: [VendorPaymentsService],
>>>>>>> e6d33d8 (add new files and folders)
})
export class VendorPaymentsModule {}