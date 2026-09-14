import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  UseInterceptors,
  UploadedFile,
  Res,
  HttpCode,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { VendorPricelistsService } from './vendor-pricelists.service';
import { UploadPricelistDto } from './dto/upload-pricelist.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@Controller('vendor-pricelists')
@RequireModule('vendor-pricelists')
export class VendorPricelistsController {
  constructor(private readonly service: VendorPricelistsService) {}

  @Get('template')
  downloadTemplate(@Res() res: Response) {
    const buffer = this.service.downloadTemplate();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="template-pricelist.xlsx"',
    );
    res.send(buffer);
  }

  @Get('compare')
  compare(@Query('search') search: string) {
    return this.service.compare(search);
  }

  @Get()
  findAll(@Query('vendorId') vendorId?: string) {
    return this.service.findAll(vendorId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }), // batas 15 MB buat pricelist .xlsx/.xls/.pdf — cegah upload raksasa membebani RAM/parsing xlsx
  )
  upload(
    @Body() dto: UploadPricelistDto,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: any,
  ) {
    return this.service.upload(dto, file, user.id);
  }

  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
