import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApprovalsService } from './approvals.service';
import { ApprovalActionDto } from './dto/approval-action.dto';
import { CreateApprovalDto } from './dto/create-approval.dto';
import { RequireModule } from '../auth/decorators/require-module.decorator';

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
  create(@Body() body: CreateApprovalDto) {
    return this.approvalsService.create(body);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string, @Body() body: ApprovalActionDto) {
    return this.approvalsService.approve(id, body.approverId, body.note);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string, @Body() body: ApprovalActionDto) {
    return this.approvalsService.reject(id, body.approverId, body.note);
  }
}
