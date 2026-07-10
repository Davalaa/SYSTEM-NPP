-- Backfill: chart_of_accounts, journal_entries, journal_entry_lines, dan
-- payrolls sudah ada di database live (dibuat di luar migration history),
-- tapi tidak pernah tercatat di migration manapun. Migrasi berikutnya
-- (20260708231500_add_manual_income) mengasumsikan journal_entries sudah
-- ada. Pakai CREATE TABLE IF NOT EXISTS + guarded FK supaya:
--   - di database live: no-op aman, tabel & FK sudah ada persis begini.
--   - di database baru/test: tabel dibuat duluan sebelum dipakai migrasi berikutnya.

CREATE TABLE IF NOT EXISTS `chart_of_accounts` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `type` ENUM('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE') NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `description` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `chart_of_accounts_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `journal_entries` (
    `id` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `description` TEXT NOT NULL,
    `refType` ENUM('INVOICE', 'PAYMENT', 'VENDOR_BILL', 'VENDOR_PAYMENT', 'PAYROLL', 'MANUAL_EXPENSE', 'MANUAL_INCOME', 'MANUAL') NOT NULL,
    `refId` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `journal_entry_lines` (
    `id` VARCHAR(191) NOT NULL,
    `journalEntryId` VARCHAR(191) NOT NULL,
    `debitAccountId` VARCHAR(191) NOT NULL,
    `creditAccountId` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `description` TEXT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payrolls` (
    `id` VARCHAR(191) NOT NULL,
    `employeeName` VARCHAR(191) NOT NULL,
    `position` VARCHAR(191) NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `payDate` DATETIME(3) NOT NULL,
    `note` TEXT NULL,
    `status` ENUM('DRAFT', 'PAID') NOT NULL DEFAULT 'DRAFT',
    `period` VARCHAR(191) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Guarded FKs: cuma ditambahkan kalau belum ada, supaya aman dijalankan
-- ulang di database live yang FK-nya sudah ada.
SET @fk := (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'journal_entries' AND CONSTRAINT_NAME = 'journal_entries_createdById_fkey');
SET @sql := IF(@fk = 0, 'ALTER TABLE `journal_entries` ADD CONSTRAINT `journal_entries_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;', 'SELECT 1;');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk := (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'journal_entry_lines' AND CONSTRAINT_NAME = 'journal_entry_lines_journalEntryId_fkey');
SET @sql := IF(@fk = 0, 'ALTER TABLE `journal_entry_lines` ADD CONSTRAINT `journal_entry_lines_journalEntryId_fkey` FOREIGN KEY (`journalEntryId`) REFERENCES `journal_entries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;', 'SELECT 1;');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk := (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'journal_entry_lines' AND CONSTRAINT_NAME = 'journal_entry_lines_debitAccountId_fkey');
SET @sql := IF(@fk = 0, 'ALTER TABLE `journal_entry_lines` ADD CONSTRAINT `journal_entry_lines_debitAccountId_fkey` FOREIGN KEY (`debitAccountId`) REFERENCES `chart_of_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;', 'SELECT 1;');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk := (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'journal_entry_lines' AND CONSTRAINT_NAME = 'journal_entry_lines_creditAccountId_fkey');
SET @sql := IF(@fk = 0, 'ALTER TABLE `journal_entry_lines` ADD CONSTRAINT `journal_entry_lines_creditAccountId_fkey` FOREIGN KEY (`creditAccountId`) REFERENCES `chart_of_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;', 'SELECT 1;');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk := (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'payrolls' AND CONSTRAINT_NAME = 'payrolls_createdById_fkey');
SET @sql := IF(@fk = 0, 'ALTER TABLE `payrolls` ADD CONSTRAINT `payrolls_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;', 'SELECT 1;');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
