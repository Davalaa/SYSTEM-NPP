-- Payroll sebelumnya SELALU hardcode Bank BNI (12201000) sebagai counter-
-- account gaji, tidak peduli uangnya sungguhan keluar dari bank mana. Tambah
-- kolom cashBankAccountId (nullable, fallback ke Bank BNI kalau tidak
-- diisi), sama seperti Manual Expense/Income & Payment/VendorPayment.
ALTER TABLE `payrolls` ADD COLUMN `cashBankAccountId` VARCHAR(191) NULL;

ALTER TABLE `payrolls` ADD CONSTRAINT `payrolls_cashBankAccountId_fkey` FOREIGN KEY (`cashBankAccountId`) REFERENCES `chart_of_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
