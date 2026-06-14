import { Test, TestingModule } from '@nestjs/testing';
import { VendorPaymentsService } from './vendor-payments.service';

describe('VendorPaymentsService', () => {
  let service: VendorPaymentsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [VendorPaymentsService],
    }).compile();

    service = module.get<VendorPaymentsService>(VendorPaymentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
