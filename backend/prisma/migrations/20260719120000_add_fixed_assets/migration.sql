-- Fitur Aset Tetap: catat aset baru (Dr Aset / Cr Bank) maupun aset lama yang
-- sudah ada sebelum sistem ini dipakai (Dr Aset / Cr Akumulasi Penyusutan +
-- Cr Laba Belum Dibagi, sama pola dengan Saldo Awal Kas & Bank).
ALTER TABLE `journal_entries` MODIFY `refType` ENUM('INVOICE', 'PAYMENT', 'VENDOR_BILL', 'VENDOR_PAYMENT', 'PAYROLL', 'MANUAL_EXPENSE', 'MANUAL_INCOME', 'MANUAL', 'OPENING_BALANCE', 'FIXED_ASSET') NOT NULL;

CREATE TABLE `fixed_assets` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `accountName` VARCHAR(191) NOT NULL,
    `source` ENUM('NEW_PURCHASE', 'OPENING_BALANCE') NOT NULL,
    `acquisitionDate` DATETIME(3) NOT NULL,
    `acquisitionCost` DECIMAL(18, 2) NOT NULL,
    `initialAccumulatedDepreciation` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `cashBankAccountId` VARCHAR(191) NULL,
    `note` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `fixed_assets` ADD CONSTRAINT `fixed_assets_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `fixed_assets` ADD CONSTRAINT `fixed_assets_cashBankAccountId_fkey` FOREIGN KEY (`cashBankAccountId`) REFERENCES `chart_of_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
