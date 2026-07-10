-- AlterTable
ALTER TABLE `journal_entries` MODIFY `refType` ENUM('INVOICE', 'PAYMENT', 'VENDOR_BILL', 'VENDOR_PAYMENT', 'PAYROLL', 'MANUAL_EXPENSE', 'MANUAL_INCOME', 'MANUAL') NOT NULL;

-- CreateTable
CREATE TABLE `manual_income` (
    `id` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `category` ENUM('PPN', 'BUNGA_BANK', 'REFUND_VENDOR', 'PENDAPATAN_LAINNYA') NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `note` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `manual_income` ADD CONSTRAINT `manual_income_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
