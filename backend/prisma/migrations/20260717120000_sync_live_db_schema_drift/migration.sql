-- Sync accumulated schema drift between schema.prisma and the live database.
-- Several fields (chart_of_accounts hierarchy/cashflow, invoice closing
-- workflow, payments/vendor_payments cash-bank link, sales_orders channel)
-- were added to schema.prisma but never migrated against this database.
-- Separately, two older pending migrations no longer match live reality:
--   - 20260713083400_remove_product_tax_columns: the columns it drops were
--     already removed from `products` outside migration history.
--   - 20260716000001_replace_manual_category_with_account_code: it CREATEs
--     manual_income, but that table already exists here with the old
--     `category` enum instead of accountCode/accountName.
-- Both are resolved as already-applied (see deploy notes) and this
-- migration performs the real, data-preserving reconciliation instead.

-- ── chart_of_accounts: hierarchy + cash flow classification ──────────
ALTER TABLE `chart_of_accounts`
  ADD COLUMN `cashFlowCategory` ENUM('OPERATING', 'INVESTING', 'FINANCING', 'EXCLUDED') NOT NULL DEFAULT 'OPERATING',
  ADD COLUMN `isHeader` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `isPostable` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `parentId` VARCHAR(191) NULL;

CREATE INDEX `chart_of_accounts_parentId_idx` ON `chart_of_accounts`(`parentId`);
CREATE INDEX `chart_of_accounts_type_isPostable_idx` ON `chart_of_accounts`(`type`, `isPostable`);
CREATE INDEX `chart_of_accounts_cashFlowCategory_idx` ON `chart_of_accounts`(`cashFlowCategory`);

ALTER TABLE `chart_of_accounts`
  ADD CONSTRAINT `chart_of_accounts_parentId_fkey`
    FOREIGN KEY (`parentId`) REFERENCES `chart_of_accounts`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- ── invoices: closing-with-adjustment workflow ────────────────────────
ALTER TABLE `invoices`
  ADD COLUMN `adjustmentNote` TEXT NULL,
  ADD COLUMN `closedAt` DATETIME(3) NULL,
  ADD COLUMN `closedByUserId` VARCHAR(191) NULL,
  MODIFY `status` ENUM('UNPAID', 'PARTIAL', 'PAID', 'CLOSED_WITH_ADJUSTMENT', 'CANCELLED') NOT NULL DEFAULT 'UNPAID';

-- ── sales_orders: channel (reguler / inaproc) ─────────────────────────
ALTER TABLE `sales_orders`
  ADD COLUMN `channel` ENUM('REGULER', 'INAPROC') NOT NULL DEFAULT 'REGULER';

-- ── payments / vendor_payments: link to cash/bank GL account ─────────
ALTER TABLE `payments`
  ADD COLUMN `cashBankAccountId` VARCHAR(191) NULL;
ALTER TABLE `vendor_payments`
  ADD COLUMN `cashBankAccountId` VARCHAR(191) NULL;

ALTER TABLE `payments`
  ADD CONSTRAINT `payments_cashBankAccountId_fkey`
    FOREIGN KEY (`cashBankAccountId`) REFERENCES `chart_of_accounts`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `vendor_payments`
  ADD CONSTRAINT `vendor_payments_cashBankAccountId_fkey`
    FOREIGN KEY (`cashBankAccountId`) REFERENCES `chart_of_accounts`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- ── manual_income: category enum -> GL accountCode/accountName ───────
-- Best-effort mapping from the old category enum to 8-digit GL codes
-- (adjust individual rows later via the UI if a different account fits):
--   PPN                 -> 70900000 Pendapatan Lainnya
--   BUNGA_BANK          -> 70100000 Jasa Giro
--   REFUND_VENDOR       -> 70900000 Pendapatan Lainnya
--   PENDAPATAN_LAINNYA  -> 70900000 Pendapatan Lainnya
-- Guarded on `category` still existing: on a fresh database replay,
-- 20260715235959_drop_manual_income_for_recreate + 20260716000001 already
-- (re)create `manual_income` in its final accountCode/accountName shape, so
-- this conversion is a no-op there. On the live database `category` was
-- still present at this point in history, so the conversion below applies.
SET @manual_income_has_category = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'manual_income' AND COLUMN_NAME = 'category'
);

SET @sql = IF(@manual_income_has_category > 0,
  'ALTER TABLE `manual_income` ADD COLUMN `accountCode` VARCHAR(191) NULL, ADD COLUMN `accountName` VARCHAR(191) NULL',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(@manual_income_has_category > 0,
  'UPDATE `manual_income` SET `accountCode` = CASE `category` WHEN ''PPN'' THEN ''70900000'' WHEN ''BUNGA_BANK'' THEN ''70100000'' WHEN ''REFUND_VENDOR'' THEN ''70900000'' WHEN ''PENDAPATAN_LAINNYA'' THEN ''70900000'' END, `accountName` = CASE `category` WHEN ''PPN'' THEN ''Pendapatan Lainnya'' WHEN ''BUNGA_BANK'' THEN ''Jasa Giro'' WHEN ''REFUND_VENDOR'' THEN ''Pendapatan Lainnya'' WHEN ''PENDAPATAN_LAINNYA'' THEN ''Pendapatan Lainnya'' END',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(@manual_income_has_category > 0,
  'ALTER TABLE `manual_income` MODIFY COLUMN `accountCode` VARCHAR(191) NOT NULL, MODIFY COLUMN `accountName` VARCHAR(191) NOT NULL',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(@manual_income_has_category > 0,
  'ALTER TABLE `manual_income` DROP COLUMN `category`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── manual_expenses: category enum -> GL accountCode/accountName ─────
-- Best-effort mapping (adjust individual rows later via the UI if needed):
--   FEE_MARKETING       -> 61990000 By. Pemasaran Lainnya
--   BIAYA_OPERASIONAL   -> 62119000 By. Umum Lainnya
--   BIAYA_ADMINISTRASI  -> 62209000 By. Administrasi Lainnya
--   PPN                 -> 62113000 By. Pajak (PPh Pasal 21, Denda dan Bunga Pajak)
--   BIAYA_LAINNYA       -> 80900000 By. Lainnya
ALTER TABLE `manual_expenses`
  ADD COLUMN `accountCode` VARCHAR(191) NULL,
  ADD COLUMN `accountName` VARCHAR(191) NULL;

UPDATE `manual_expenses` SET
  `accountCode` = CASE `category`
    WHEN 'FEE_MARKETING' THEN '61990000'
    WHEN 'BIAYA_OPERASIONAL' THEN '62119000'
    WHEN 'BIAYA_ADMINISTRASI' THEN '62209000'
    WHEN 'PPN' THEN '62113000'
    WHEN 'BIAYA_LAINNYA' THEN '80900000'
  END,
  `accountName` = CASE `category`
    WHEN 'FEE_MARKETING' THEN 'By. Pemasaran Lainnya'
    WHEN 'BIAYA_OPERASIONAL' THEN 'By. Umum Lainnya'
    WHEN 'BIAYA_ADMINISTRASI' THEN 'By. Administrasi Lainnya'
    WHEN 'PPN' THEN 'By. Pajak (PPh Pasal 21, Denda dan Bunga Pajak)'
    WHEN 'BIAYA_LAINNYA' THEN 'By. Lainnya'
  END;

ALTER TABLE `manual_expenses`
  MODIFY COLUMN `accountCode` VARCHAR(191) NOT NULL,
  MODIFY COLUMN `accountName` VARCHAR(191) NOT NULL;

ALTER TABLE `manual_expenses` DROP COLUMN `category`;
