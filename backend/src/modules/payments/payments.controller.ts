import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreatePaymentFromInvoiceDto } from './dto/create-payment-from-invoice.dto';
import { PaymentsService } from './payments.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  findAll() {
    return this.paymentsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.paymentsService.findOne(id);
  }

  @Post('from-invoice/:invoiceId')
  createFromInvoice(
    @Param('invoiceId') invoiceId: string,
    @Body() dto: CreatePaymentFromInvoiceDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.paymentsService.createFromInvoice(invoiceId, dto, user.id);
  }
}
