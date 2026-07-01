import { Controller, Get, Query } from '@nestjs/common';
import { JournalRefType } from '@prisma/client';
import { AccountingService } from './accounting.service';

@Controller('accounting')
export class AccountingController {
  constructor(private readonly service: AccountingService) {}

  @Get('coa')
  getCoA() {
    return this.service.getCoA();
  }

  @Get('journals')
  findAll(
    @Query('from')     from?: string,
    @Query('to')       to?: string,
    @Query('refType')  refType?: string,
  ) {
    return this.service.findAllJournals({
      from:    from    ? new Date(from) : undefined,
      to:      to      ? new Date(to)   : undefined,
      refType: refType ? (refType as JournalRefType) : undefined,
    });
  }

  @Get('cashflow/summary')
  summary() {
    return this.service.getCashflowSummary();
  }

  @Get('cashflow/projection')
  projection() {
    return this.service.getCashflowProjection();
  }

  @Get('cashflow/monthly')
  monthly(@Query('year') year?: string) {
    return this.service.getMonthlyCashflow(Number(year) || new Date().getFullYear());
  }
}
