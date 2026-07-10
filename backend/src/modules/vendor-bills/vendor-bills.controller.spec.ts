import { Test, TestingModule } from '@nestjs/testing';
import { VendorBillsController } from './vendor-bills.controller';
import { VendorBillsService } from './vendor-bills.service';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';

describe('VendorBillsController', () => {
  let controller: VendorBillsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VendorBillsController],
      providers: [
        { provide: VendorBillsService, useValue: {} },
        { provide: PdfService, useValue: {} },
        { provide: CompanySettingsService, useValue: {} },
      ],
    }).compile();

    controller = module.get<VendorBillsController>(VendorBillsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
