import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Patch,
} from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { CreatePayrollDto } from './dto/create-payroll.dto';
import { MarkPayrollPaidDto } from './dto/mark-payroll-paid.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@Controller('payroll')
@RequireModule('payroll')
export class PayrollController {
  constructor(private readonly service: PayrollService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() dto: CreatePayrollDto, @CurrentUser() user: any) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id/pay')
  markPaid(
    @Param('id') id: string,
    @Body() dto: MarkPayrollPaidDto,
    @CurrentUser() user: any,
  ) {
    return this.service.markPaid(id, user.id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
