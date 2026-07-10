import { Module } from '@nestjs/common';
import { ManualIncomeController } from './manual-income.controller';
import { ManualIncomeService } from './manual-income.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { AccountingModule } from '../accounting/accounting.module';

@Module({
  imports: [PrismaModule, AccountingModule],
  controllers: [ManualIncomeController],
  providers: [ManualIncomeService],
})
export class ManualIncomeModule {}
