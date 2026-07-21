import { Body, Controller, Get, Put } from '@nestjs/common';
import { OpeningBalanceService } from './opening-balance.service';
import { UpdateOpeningBalanceDto } from './dto/update-opening-balance.dto';
import { SetCashAccountsDto } from './dto/set-cash-accounts.dto';
import { SetShareAccountsDto } from './dto/set-share-accounts.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@Controller('opening-balance')
@RequireModule('opening-balance')
export class OpeningBalanceController {
  constructor(private readonly service: OpeningBalanceService) {}

  @Get()
  get() {
    return this.service.get();
  }

  @Put()
  update(@Body() dto: UpdateOpeningBalanceDto) {
    return this.service.update(dto);
  }

  @Get('cash-accounts')
  getCashAccounts() {
    return this.service.getCashAccounts();
  }

  @Put('cash-accounts')
  setCashAccounts(@Body() dto: SetCashAccountsDto, @CurrentUser() user: any) {
    return this.service.setCashAccounts(dto, user.id);
  }

  @Get('share-accounts')
  getShareAccounts() {
    return this.service.getShareAccounts();
  }

  @Put('share-accounts')
  setShareAccounts(@Body() dto: SetShareAccountsDto, @CurrentUser() user: any) {
    return this.service.setShareAccounts(dto, user.id);
  }
}
