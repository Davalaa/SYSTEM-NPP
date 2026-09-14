import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ManualIncomeService } from './manual-income.service';
import { CreateManualIncomeDto } from './dto/create-manual-income.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@Controller('manual-income')
@RequireModule('manual-income')
export class ManualIncomeController {
  constructor(private readonly service: ManualIncomeService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() dto: CreateManualIncomeDto, @CurrentUser() user: any) {
    return this.service.create(dto, user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
