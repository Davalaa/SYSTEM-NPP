import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApprovalsService } from './approvals.service';
import { ApprovalActionDto } from './dto/approval-action.dto';
import { CreateApprovalDto } from './dto/create-approval.dto';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import type { AuthUser } from '../auth/decorators/current-user.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Approvals')
@ApiBearerAuth()
@Controller('approvals')
@RequireModule('approvals')
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get()
  findAll() {
    return this.approvalsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.approvalsService.findOne(id);
  }

  @Post()
  create(@Body() body: CreateApprovalDto, @CurrentUser() user: AuthUser) {
    return this.approvalsService.create({ ...body, requestedById: user.id });
  }

  @Post(':id/approve')
  approve(
    @Param('id') id: string,
    @Body() body: ApprovalActionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.approvalsService.approve(id, user.id, body.note);
  }

  @Post(':id/reject')
  reject(
    @Param('id') id: string,
    @Body() body: ApprovalActionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.approvalsService.reject(id, user.id, body.note);
  }
}
