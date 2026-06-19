import { Module } from '@nestjs/common';
<<<<<<< HEAD
=======
import { PrismaModule } from '../../prisma/prisma.module';
>>>>>>> e6d33d8 (add new files and folders)
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
<<<<<<< HEAD
  controllers: [DashboardController],
  providers: [DashboardService],
=======
  imports: [PrismaModule],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
>>>>>>> e6d33d8 (add new files and folders)
})
export class DashboardModule {}