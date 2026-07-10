-- AlterTable
ALTER TABLE `company_settings` ADD COLUMN `city` VARCHAR(191) NULL,
    ADD COLUMN `signatoryName` VARCHAR(191) NULL,
    ADD COLUMN `signatoryTitle` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `invoice_items` ADD COLUMN `costPrice` DECIMAL(18, 2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `invoices` ADD COLUMN `cogsAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `recipientName` TEXT NULL,
    ADD COLUMN `shippingCost` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `subject` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `quotations` ADD COLUMN `recipientName` TEXT NULL,
    ADD COLUMN `subject` VARCHAR(191) NULL;
