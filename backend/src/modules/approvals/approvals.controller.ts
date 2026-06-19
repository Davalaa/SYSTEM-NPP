import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApprovalsService } from './approvals.service';
import { ApprovalActionDto } from './dto/approval-action.dto';
import { CreateApprovalDto } from './dto/create-approval.dto';

@ApiTags('Approvals')
@ApiBearerAuth()
@Controller('approvals')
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
<<<<<<< HEAD
    return this.approvalsService.approve(id, body.approverId, body.note);
=======
    return this.approvalsService.approve(
      id,
      body?.approverId,
      body?.note,
    );
>>>>>>> e6d33d8 (add new files and folders)
  }

  @Post(':id/reject')
  reject(@Param('id') id: string, @Body() body: ApprovalActionDto) {
<<<<<<< HEAD
    return this.approvalsService.reject(id, body.approverId, body.note);
=======
    return this.approvalsService.reject(
      id,
      body?.approverId,
      body?.note,
    );
>>>>>>> e6d33d8 (add new files and folders)
  }
}