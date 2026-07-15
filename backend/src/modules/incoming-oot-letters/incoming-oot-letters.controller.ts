import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { IncomingOotLettersService } from './incoming-oot-letters.service';
import { CreateIncomingOotLetterDto } from './dto/create-incoming-oot-letter.dto';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';

// Pakai permission key 'oot-orders' yang sama — surat ini tampil sebagai tab
// di halaman OOT/Prekursor yang sama, bukan menu terpisah.
@Controller('incoming-oot-letters')
@RequireModule('oot-orders')
export class IncomingOotLettersController {
  constructor(private readonly incomingOotLettersService: IncomingOotLettersService) {}

  @Get()
  findAll(
    @Query('customerId') customerId?: string,
    @Query('salesOrderId') salesOrderId?: string,
  ) {
    return this.incomingOotLettersService.findAll(customerId, salesOrderId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.incomingOotLettersService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateIncomingOotLetterDto, @CurrentUser() user: AuthUser) {
    return this.incomingOotLettersService.create(dto, user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.incomingOotLettersService.remove(id);
  }
}
