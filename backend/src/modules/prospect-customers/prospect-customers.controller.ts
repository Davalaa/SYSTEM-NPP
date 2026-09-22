import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProspectCustomersService } from './prospect-customers.service';
import { CreateProspectCustomerDto } from './dto/create-prospect-customer.dto';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Prospect Customers')
@ApiBearerAuth()
@Controller('prospect-customers')
@RequireModule('customers')
export class ProspectCustomersController {
  constructor(private readonly service: ProspectCustomersService) {}

  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('type') type?: string,
    @Query('status') status?: string,
  ) {
    return this.service.findAll(search, type, status);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateProspectCustomerDto) {
    return this.service.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: Partial<CreateProspectCustomerDto>) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
