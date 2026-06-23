import { Controller, Get } from '@nestjs/common';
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
}