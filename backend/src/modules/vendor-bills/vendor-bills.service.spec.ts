import { Test, TestingModule } from '@nestjs/testing';
import { VendorBillsService } from './vendor-bills.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';

describe('VendorBillsService', () => {
  let service: VendorBillsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VendorBillsService,
        { provide: PrismaService, useValue: {} },
        { provide: AccountingService, useValue: {} },
      ],
    }).compile();

    service = module.get<VendorBillsService>(VendorBillsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
