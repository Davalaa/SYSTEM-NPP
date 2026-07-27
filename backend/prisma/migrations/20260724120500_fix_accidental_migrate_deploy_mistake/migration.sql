-- Corrective migration: an earlier `prisma migrate deploy` run was mistakenly
-- executed for real against this database instead of being resolved as
-- already-applied, which (a) resurrected `taxable`/`defaultTaxRate` on
-- `products` (already removed intentionally, outside migration history) and
-- (b) dropped the empty, unused `manual_income` table. This restores both to
-- the state described by schema.prisma / 20260717120000_sync_live_db_schema_drift.
--
-- Guarded so it is also a clean no-op on a fresh database replay, where
-- 20260713083300/20260713083400 and 20260715235959/20260716000001 already
-- leave `products` and `manual_income` in the correct final shape.

SET @has_taxable = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'taxable'
);
SET @sql = IF(@has_taxable > 0,
  'ALTER TABLE `products` DROP COLUMN `taxable`, DROP COLUMN `defaultTaxRate`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_manual_income = (
  SELECT COUNT(*) FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'manual_income'
);
SET @sql = IF(@has_manual_income = 0,
  'CREATE TABLE `manual_income` (
    `id` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `note` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `accountName` VARCHAR(191) NOT NULL,
    `cashBankAccountId` VARCHAR(191) NULL,
    PRIMARY KEY (`id`)
  ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk1_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'manual_income'
    AND CONSTRAINT_NAME = 'manual_income_createdById_fkey'
);
SET @sql = IF(@fk1_exists = 0,
  'ALTER TABLE `manual_income` ADD CONSTRAINT `manual_income_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk2_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'manual_income'
    AND CONSTRAINT_NAME = 'manual_income_cashBankAccountId_fkey'
);
SET @sql = IF(@fk2_exists = 0,
  'ALTER TABLE `manual_income` ADD CONSTRAINT `manual_income_cashBankAccountId_fkey` FOREIGN KEY (`cashBankAccountId`) REFERENCES `chart_of_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
