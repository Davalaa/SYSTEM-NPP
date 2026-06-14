import { Test, TestingModule } from '@nestjs/testing';
import { VendorPaymentsController } from './vendor-payments.controller';

describe('VendorPaymentsController', () => {
  let controller: VendorPaymentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VendorPaymentsController],
    }).compile();

    controller = module.get<VendorPaymentsController>(VendorPaymentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
