import { Test, TestingModule } from '@nestjs/testing';
import { VendorBillsService } from './vendor-bills.service';

describe('VendorBillsService', () => {
  let service: VendorBillsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [VendorBillsService],
    }).compile();

    service = module.get<VendorBillsService>(VendorBillsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
