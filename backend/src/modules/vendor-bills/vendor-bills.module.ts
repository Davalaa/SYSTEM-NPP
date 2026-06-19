import { Module } from '@nestjs/common';
<<<<<<< HEAD
=======
import { PrismaModule } from '../../prisma/prisma.module';
>>>>>>> e6d33d8 (add new files and folders)
import { VendorBillsController } from './vendor-bills.controller';
import { VendorBillsService } from './vendor-bills.service';

@Module({
<<<<<<< HEAD
  controllers: [VendorBillsController],
  providers: [VendorBillsService],
=======
  imports: [PrismaModule],
  controllers: [VendorBillsController],
  providers: [VendorBillsService],
  exports: [VendorBillsService],
>>>>>>> e6d33d8 (add new files and folders)
})
export class VendorBillsModule {}