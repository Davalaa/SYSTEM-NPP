import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { StockInDto } from './dto/stock-in.dto';
import { StockOutDto } from './dto/stock-out.dto';
import { StockAdjustmentDto } from './dto/stock-adjustment.dto';

@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('stock-balances')
  getStockBalances() {
    return this.inventoryService.getStockBalances();
  }

  @Get('stock-batches')
  getStockBatches() {
    return this.inventoryService.getStockBatches();
  }

  @Get('stock-movements')
  getStockMovements() {
    return this.inventoryService.getStockMovements();
  }

  @Post('stock-in')
  stockIn(@Body() dto: StockInDto) {
    return this.inventoryService.stockIn(dto);
  }

  @Post('stock-out')
  stockOut(@Body() dto: StockOutDto) {
    return this.inventoryService.stockOut(dto);
  }

  @Post('stock-adjustment')
  stockAdjustment(@Body() dto: StockAdjustmentDto) {
    return this.inventoryService.stockAdjustment(dto);
  }

  @Get('reorder-alerts')
  getReorderAlerts() {
    return this.inventoryService.getReorderAlerts();
  }
}
