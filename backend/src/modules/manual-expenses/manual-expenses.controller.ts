import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ManualExpensesService } from './manual-expenses.service';
import { CreateManualExpenseDto } from './dto/create-manual-expense.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@Controller('manual-expenses')
@RequireModule('manual-expenses')
export class ManualExpensesController {
  constructor(private readonly service: ManualExpensesService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() dto: CreateManualExpenseDto, @CurrentUser() user: any) {
    return this.service.create(dto, user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}
