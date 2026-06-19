<<<<<<< HEAD
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
=======
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
>>>>>>> e6d33d8 (add new files and folders)
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { QuotationsService } from './quotations.service';

class SubmitQuotationApprovalDto {
  @ApiPropertyOptional({
    example: 'user-uuid-here',
  })
  @IsOptional()
  @IsString()
  requestedById?: string;
}

@ApiTags('Quotations')
@ApiBearerAuth()
@Controller('quotations')
export class QuotationsController {
  constructor(private readonly quotationsService: QuotationsService) {}

  @Post()
  create(@Body() dto: CreateQuotationDto) {
    return this.quotationsService.create(dto);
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

<<<<<<< HEAD
=======
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.quotationsService.remove(id);
  }

>>>>>>> e6d33d8 (add new files and folders)
  @Post(':id/submit-approval')
  submitApproval(
    @Param('id') id: string,
    @Body() body: SubmitQuotationApprovalDto,
  ) {
    return this.quotationsService.submitApproval(id, body.requestedById);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string) {
    return this.quotationsService.approve(id);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string) {
    return this.quotationsService.reject(id);
  }
}