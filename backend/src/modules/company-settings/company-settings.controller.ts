import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CompanySettingsService } from './company-settings.service';
import { UpdateCompanySettingDto } from './dto/update-company-setting.dto';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Company Settings')
@ApiBearerAuth()
@Controller('company-settings')
@RequireModule('company-settings')
export class CompanySettingsController {
  constructor(private readonly service: CompanySettingsService) {}

  @Get()
  get() {
    return this.service.get();
  }

  @Put()
  update(@Body() dto: UpdateCompanySettingDto) {
    return this.service.update(dto);
  }

  @Post('logo')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }), // service sendiri masih menegakkan batas 1 MB — ini cuma jaga-jaga di level multer biar upload raksasa gak sempat kebuffer penuh ke RAM
  )
  uploadLogo(@UploadedFile() file: Express.Multer.File) {
    return this.service.uploadLogo(file);
  }
}
