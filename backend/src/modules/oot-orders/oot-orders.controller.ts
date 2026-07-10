import { Body, Controller, Delete, Get, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { OotOrdersService } from './oot-orders.service';
import { CreateOotOrderDto } from './dto/create-oot-order.dto';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { PdfService } from '../pdf/pdf.service';
import { buildOotOrderPdf } from '../pdf/templates/oot-order-template';
import { CompanySettingsService } from '../company-settings/company-settings.service';

@Controller('oot-orders')
@RequireModule('oot-orders')
export class OotOrdersController {
  constructor(
    private readonly ootOrdersService: OotOrdersService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.ootOrdersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ootOrdersService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateOotOrderDto, @CurrentUser() user: AuthUser) {
    return this.ootOrdersService.create(dto, user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ootOrdersService.remove(id);
  }

  @Get(':id/pdf')
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const order = await this.ootOrdersService.findOne(id);
    const company = await this.companySettings.get();
    const docDefinition = buildOotOrderPdf(order as any, company);
    const pdfBuffer = await this.pdfService.generate(docDefinition);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${order.letterNo.replace(/\//g, '-')}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
