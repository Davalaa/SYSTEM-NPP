import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('ar-aging')
  getArAging() {
    return this.reportsService.getArAging();
  }

  @Get('ap-aging')
  getApAging() {
    return this.reportsService.getApAging();
  }

  @Get('expenses')
  getExpenses(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.getExpenseReport({
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
  }

  @Get('income')
  getIncome(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reportsService.getIncomeReport({
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
  }
}
