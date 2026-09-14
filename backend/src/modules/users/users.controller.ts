import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';
import { UsersService } from './users.service';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';
import {
  buildReportPdf,
  type ReportColumn,
} from '../pdf/templates/report-table';
import { buildExcelBuffer, type ExcelColumn } from '../../common/excel.helper';

@ApiTags('Users')
@ApiBearerAuth()
@Roles('SUPERADMIN', 'ADMIN')
@Controller('users')
@RequireModule('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly pdfService: PdfService,
    private readonly companySettings: CompanySettingsService,
  ) {}

  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  private async buildRows() {
    const users = await this.usersService.findAll();
    return users.map((u) => ({
      name: u.name,
      email: u.email,
      role: u.role.name,
      status: u.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif',
    }));
  }

  @Get('export/pdf')
  async downloadPdf(@Res() res: Response) {
    const rows = await this.buildRows();
    const company = await this.companySettings.get();

    const columns: ReportColumn[] = [
      { header: 'Nama', key: 'name', width: '*' },
      { header: 'Email', key: 'email', width: 160 },
      { header: 'Role', key: 'role', width: 90 },
      { header: 'Status', key: 'status', width: 70 },
    ];

    const docDefinition = buildReportPdf(company, {
      docTitle: 'DAFTAR USER',
      docSubtitle: `Total: ${rows.length} user`,
      columns,
      rows,
    });

    const buffer = await this.pdfService.generate(docDefinition);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="daftar-user.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/excel')
  async downloadExcel(@Res() res: Response) {
    const rows = await this.buildRows();

    const columns: ExcelColumn[] = [
      { header: 'Nama', key: 'name' },
      { header: 'Email', key: 'email' },
      { header: 'Role', key: 'role' },
      { header: 'Status', key: 'status' },
    ];

    const buffer = buildExcelBuffer('User', columns, rows);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="daftar-user.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('roles')
  findAllRoles() {
    return this.usersService.findAllRoles();
  }

  @Get('online')
  findOnline() {
    return this.usersService.findOnline();
  }

  @Patch('roles/:id/permissions')
  updateRolePermissions(
    @Param('id') id: string,
    @Body() dto: UpdateRolePermissionsDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (user.role !== 'SUPERADMIN') {
      throw new ForbiddenException(
        'Hanya SUPERADMIN yang bisa mengubah hak akses role',
      );
    }
    return this.usersService.updateRolePermissions(id, dto.permissions);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateUserDto, @CurrentUser() user: AuthUser) {
    return this.usersService.create(dto, user);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: AuthUser,
  ) {
    // Ganti password (termasuk punya sendiri) cuma boleh SUPERADMIN — supaya
    // kalau ada admin/staff lupa password, yang bisa bantu reset cuma
    // SUPERADMIN, bukan sesama user modul "users" yang mana pun.
    if (dto.password && user.role !== 'SUPERADMIN') {
      throw new ForbiddenException(
        'Hanya SUPERADMIN yang bisa mengubah password',
      );
    }
    return this.usersService.update(id, dto, user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (id === user.id && dto.status === 'INACTIVE') {
      throw new BadRequestException(
        'Anda tidak dapat menonaktifkan akun Anda sendiri',
      );
    }
    return this.usersService.updateStatus(id, dto.status, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (id === user.id) {
      throw new BadRequestException(
        'Anda tidak dapat menonaktifkan akun Anda sendiri',
      );
    }

    return this.usersService.remove(id, user);
  }
}
