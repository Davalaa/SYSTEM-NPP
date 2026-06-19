import { Module } from '@nestjs/common';
<<<<<<< HEAD
=======
import { PrismaModule } from '../../prisma/prisma.module';
>>>>>>> e6d33d8 (add new files and folders)
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

@Module({
<<<<<<< HEAD
  controllers: [InvoicesController],
  providers: [InvoicesService],
=======
  imports: [PrismaModule],
  controllers: [InvoicesController],
  providers: [InvoicesService],
  exports: [InvoicesService],
>>>>>>> e6d33d8 (add new files and folders)
})
export class InvoicesModule {}