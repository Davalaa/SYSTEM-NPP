import { Body, Controller, Get, Param, Patch, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { CreatePurchaseRequestDto } from './dto/create-purchase-request.dto';
import { UpdatePurchaseRequestDto } from './dto/update-purchase-request.dto';
import { PurchaseRequestsService } from './purchase-requests.service';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import { buildPurchaseRequestPdf } from '../pdf/templates/purchase-request-template';

class SubmitPurchaseRequestApprovalDto {
  @ApiProperty({
    example: 'user-uuid-here',
    description: 'User yang meminta (requester). Wajib diisi.',
  })
  @IsNotEmpty({ message: 'Diminta Oleh wajib dipilih' })
  @IsString()
  requestedById: string;
}

@ApiTags('Purchase Requests')
@ApiBearerAuth()
@Controller('purchase-requests')
export class PurchaseRequestsController {
  constructor(
    private readonly purchaseRequestsService: PurchaseRequestsService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Post()
  create(@Body() dto: CreatePurchaseRequestDto) {
    return this.purchaseRequestsService.create(dto);
  }

  @Get()
  findAll() {
    return this.purchaseRequestsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.purchaseRequestsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePurchaseRequestDto) {
    return this.purchaseRequestsService.update(id, dto);
  }

  @Post(':id/submit-approval')
  submitApproval(
    @Param('id') id: string,
    @Body() body: SubmitPurchaseRequestApprovalDto,
  ) {
    return this.purchaseRequestsService.submitApproval(id, body.requestedById);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.purchaseRequestsService.approve(id, user.id);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string) {
    return this.purchaseRequestsService.reject(id);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.purchaseRequestsService.cancel(id);
  }

  @Get(':id/pdf')
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const pr = await this.purchaseRequestsService.findOne(id);
    const company = await this.companySettings.get();
    const docDefinition = buildPurchaseRequestPdf(company, pr as any);
    const pdfBuffer = await this.pdfService.generate(docDefinition);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${pr.requestNo}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
