import { Test, TestingModule } from '@nestjs/testing';
import { VendorPaymentsService } from './vendor-payments.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingService } from '../accounting/accounting.service';

describe('VendorPaymentsService', () => {
  let service: VendorPaymentsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VendorPaymentsService,
        { provide: PrismaService, useValue: {} },
        { provide: AccountingService, useValue: {} },
      ],
    }).compile();

    service = module.get<VendorPaymentsService>(VendorPaymentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
