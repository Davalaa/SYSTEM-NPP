-- AlterTable
ALTER TABLE `customers` ADD COLUMN `province` VARCHAR(191) NULL, DROP COLUMN `npwp`;

-- AlterTable
ALTER TABLE `vendors` ADD COLUMN `province` VARCHAR(191) NULL, DROP COLUMN `npwp`;
