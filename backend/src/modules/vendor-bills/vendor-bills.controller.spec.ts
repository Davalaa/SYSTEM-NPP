import { Test, TestingModule } from '@nestjs/testing';
import { VendorBillsController } from './vendor-bills.controller';

describe('VendorBillsController', () => {
  let controller: VendorBillsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VendorBillsController],
    }).compile();

    controller = module.get<VendorBillsController>(VendorBillsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
