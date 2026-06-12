import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ApprovalsService } from './approvals.service';
import { CreateApprovalDto } from './dto/create-approval.dto';
import { ApprovalActionDto } from './dto/approval-action.dto';

@ApiTags('Approvals')
@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get()
  findAll() {
    return this.approvalsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.approvalsService.findOne(Number(id));
  }

  @Post()
  create(@Body() body: CreateApprovalDto) {
    return this.approvalsService.create(body);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string, @Body() body: ApprovalActionDto) {
    return this.approvalsService.approve(Number(id), body.approverId, body.note);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string, @Body() body: ApprovalActionDto) {
    return this.approvalsService.reject(Number(id), body.approverId, body.note);
  }
}