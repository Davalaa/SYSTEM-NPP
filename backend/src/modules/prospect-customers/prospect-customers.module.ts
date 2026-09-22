import { Module } from '@nestjs/common';
import { ProspectCustomersController } from './prospect-customers.controller';
import { ProspectCustomersService } from './prospect-customers.service';

@Module({
  controllers: [ProspectCustomersController],
  providers: [ProspectCustomersService],
})
export class ProspectCustomersModule {}
