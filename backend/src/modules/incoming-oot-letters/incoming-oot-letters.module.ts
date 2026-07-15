import { Module } from '@nestjs/common';
import { IncomingOotLettersController } from './incoming-oot-letters.controller';
import { IncomingOotLettersService } from './incoming-oot-letters.service';

@Module({
  controllers: [IncomingOotLettersController],
  providers: [IncomingOotLettersService],
  exports: [IncomingOotLettersService],
})
export class IncomingOotLettersModule {}
