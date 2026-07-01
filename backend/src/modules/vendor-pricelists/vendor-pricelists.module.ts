import { Module } from '@nestjs/common';
import { VendorPricelistsService } from './vendor-pricelists.service';
import { VendorPricelistsController } from './vendor-pricelists.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [VendorPricelistsController],
  providers: [VendorPricelistsService],
})
export class VendorPricelistsModule {}
