import { Module } from '@nestjs/common';
import { ManualExpensesController } from './manual-expenses.controller';
import { ManualExpensesService } from './manual-expenses.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { AccountingModule } from '../accounting/accounting.module';

@Module({
  imports: [PrismaModule, AccountingModule],
  controllers: [ManualExpensesController],
  providers: [ManualExpensesService],
})
export class ManualExpensesModule {}
