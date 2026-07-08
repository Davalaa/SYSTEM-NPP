import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
@RequireModule('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  getSummary() {
    return this.dashboardService.getSummary();
  }

  @Get('inventory-summary')
  getInventorySummary() {
    return this.dashboardService.getInventorySummary();
  }

  @Get('sales-summary')
  getSalesSummary() {
    return this.dashboardService.getSalesSummary();
  }

  @Get('purchasing-summary')
  getPurchasingSummary() {
    return this.dashboardService.getPurchasingSummary();
  }

  @Get('invoice-summary')
  getInvoiceSummary() {
    return this.dashboardService.getInvoiceSummary();
  }

  @Get('payment-summary')
  getPaymentSummary() {
    return this.dashboardService.getPaymentSummary();
  }

  @Get('vendor-payment-summary')
  getVendorPaymentSummary() {
    return this.dashboardService.getVendorPaymentSummary();
  }
}
