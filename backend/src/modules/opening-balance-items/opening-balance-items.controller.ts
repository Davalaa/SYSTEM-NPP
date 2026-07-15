import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { OpeningBalanceItemType } from '@prisma/client';
import { OpeningBalanceItemsService } from './opening-balance-items.service';
import { CreateOpeningBalanceItemDto } from './dto/create-opening-balance-item.dto';
import { CreateSettlementDto } from './dto/create-settlement.dto';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@Controller('opening-balance-items')
@RequireModule('opening-balance')
export class OpeningBalanceItemsController {
  constructor(private readonly service: OpeningBalanceItemsService) {}

  @Get()
  findAll(@Query('type') type?: OpeningBalanceItemType) {
    return this.service.findAll(type);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateOpeningBalanceItemDto) {
    return this.service.create(dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Post(':id/settlements')
  createSettlement(
    @Param('id') id: string,
    @Body() dto: CreateSettlementDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.createSettlement(id, dto, user.id);
  }
}
