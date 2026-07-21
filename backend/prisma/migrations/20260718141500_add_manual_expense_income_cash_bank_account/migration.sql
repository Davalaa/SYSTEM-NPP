-- Manual Expense/Income sebelumnya SELALU hardcode Bank BNI (12201000)
-- sebagai counter-account, tidak peduli uangnya sungguhan keluar/masuk dari
-- bank mana. Tambah kolom cashBankAccountId (nullable, fallback ke Bank BNI
-- kalau tidak diisi) supaya user bisa pilih bank yang benar, sama seperti
-- Payment & VendorPayment.
ALTER TABLE `manual_expenses` ADD COLUMN `cashBankAccountId` VARCHAR(191) NULL;

ALTER TABLE `manual_income` ADD COLUMN `cashBankAccountId` VARCHAR(191) NULL;

ALTER TABLE `manual_expenses` ADD CONSTRAINT `manual_expenses_cashBankAccountId_fkey` FOREIGN KEY (`cashBankAccountId`) REFERENCES `chart_of_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `manual_income` ADD CONSTRAINT `manual_income_cashBankAccountId_fkey` FOREIGN KEY (`cashBankAccountId`) REFERENCES `chart_of_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
