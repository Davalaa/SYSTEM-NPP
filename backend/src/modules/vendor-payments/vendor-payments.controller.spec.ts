import { Test, TestingModule } from '@nestjs/testing';
import { VendorPaymentsController } from './vendor-payments.controller';
import { VendorPaymentsService } from './vendor-payments.service';
import { PdfService } from '../pdf/pdf.service';
import { CompanySettingsService } from '../company-settings/company-settings.service';

describe('VendorPaymentsController', () => {
  let controller: VendorPaymentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VendorPaymentsController],
      providers: [
        { provide: VendorPaymentsService, useValue: {} },
        { provide: PdfService, useValue: {} },
        { provide: CompanySettingsService, useValue: {} },
      ],
    }).compile();

    controller = module.get<VendorPaymentsController>(VendorPaymentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
