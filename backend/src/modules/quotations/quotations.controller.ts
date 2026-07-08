import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { QuotationsService } from './quotations.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Res } from '@nestjs/common';
import type { Response } from 'express';
import { PdfService } from '../pdf/pdf.service';
import { buildQuotationPdf } from '../pdf/templates/quotation-template';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import { RequireModule } from '../auth/decorators/require-module.decorator';

class SubmitQuotationApprovalDto {
  @ApiProperty({
    example: 'user-uuid-here',
    description: 'User yang meminta (requester). Wajib diisi.',
  })
  @IsNotEmpty({ message: 'Diminta Oleh wajib dipilih' })
  @IsString()
  requestedById: string;
}

@ApiTags('Quotations')
@ApiBearerAuth()
@Controller('quotations')
@RequireModule('quotations')
export class QuotationsController {
  constructor(
    private readonly quotationsService: QuotationsService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Post()
  create(@Body() dto: CreateQuotationDto, @CurrentUser() user: AuthUser) {
    return this.quotationsService.create(dto, user.id);
  }

  @Get()
  findAll() {
    return this.quotationsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.quotationsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateQuotationDto) {
    return this.quotationsService.update(id, dto);
  }

  @Post(':id/submit-approval')
  submitApproval(
    @Param('id') id: string,
    @Body() body: SubmitQuotationApprovalDto,
  ) {
    return this.quotationsService.submitApproval(id, body.requestedById);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.quotationsService.approve(id, user.id);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string) {
    return this.quotationsService.reject(id);
  }

  @Get(':id/pdf')
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const quotation = await this.quotationsService.findOne(id);
    const company = await this.companySettings.get();
    const docDefinition = buildQuotationPdf(quotation as any, company);
    const pdfBuffer = await this.pdfService.generate(docDefinition);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${quotation.quotationNo}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
