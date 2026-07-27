-- Catch-up migration for remaining schema drift between schema.prisma and
-- migration history, discovered by replaying the full migration history
-- against an empty database and diffing the result against schema.prisma.
-- Like earlier drift-fix migrations in this history, several fields/tables
-- were changed directly on the live database (via db push) and never
-- captured by a migration:
--   - the `purchase_requests` / `purchase_request_items` feature was removed
--   - `quotations.salesId`, `purchase_orders.purchaseRequestId`,
--     `vendor_bills.purchaseRequestId`, `vendor_pricelist_items.hargaAwal`
--     were removed
--   - `company_settings` (VAT/SPH fields), `invoices` (NSFP fields),
--     `sales_order_items.createdById`, `sales_orders.warehouseId` FK were added
--
-- Every statement below is guarded so this migration is a no-op on the live
-- database (already in this state) and only does real work on a fresh
-- database replay.

-- ── drop FKs/indexes referencing purchase_requests, quotations.salesId ────
SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_orders' AND CONSTRAINT_NAME = 'purchase_orders_purchaseRequestId_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `purchase_orders` DROP FOREIGN KEY `purchase_orders_purchaseRequestId_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_request_items' AND CONSTRAINT_NAME = 'purchase_request_items_productId_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `purchase_request_items` DROP FOREIGN KEY `purchase_request_items_productId_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_request_items' AND CONSTRAINT_NAME = 'purchase_request_items_purchaseRequestId_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `purchase_request_items` DROP FOREIGN KEY `purchase_request_items_purchaseRequestId_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_requests' AND CONSTRAINT_NAME = 'purchase_requests_approvedById_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `purchase_requests` DROP FOREIGN KEY `purchase_requests_approvedById_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_requests' AND CONSTRAINT_NAME = 'purchase_requests_requestedById_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `purchase_requests` DROP FOREIGN KEY `purchase_requests_requestedById_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'quotations' AND CONSTRAINT_NAME = 'quotations_salesId_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `quotations` DROP FOREIGN KEY `quotations_salesId_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_bills' AND CONSTRAINT_NAME = 'vendor_bills_purchaseRequestId_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `vendor_bills` DROP FOREIGN KEY `vendor_bills_purchaseRequestId_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_orders' AND INDEX_NAME = 'purchase_orders_purchaseRequestId_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `purchase_orders` DROP INDEX `purchase_orders_purchaseRequestId_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quotations' AND INDEX_NAME = 'quotations_salesId_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `quotations` DROP INDEX `quotations_salesId_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_bills' AND INDEX_NAME = 'vendor_bills_purchaseRequestId_fkey');
SET @sql = IF(@c > 0, 'ALTER TABLE `vendor_bills` DROP INDEX `vendor_bills_purchaseRequestId_fkey`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── column additions ──────────────────────────────────────────────────
SET @c = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'company_settings' AND COLUMN_NAME = 'defaultVatRate');
SET @sql = IF(@c = 0, 'ALTER TABLE `company_settings` ADD COLUMN `defaultVatRate` DECIMAL(5, 2) NOT NULL DEFAULT 11.00, ADD COLUMN `sphSignatoryName` VARCHAR(191) NULL, ADD COLUMN `sphSignatoryTitle` VARCHAR(191) NULL, ADD COLUMN `vatEffectiveDate` DATETIME(3) NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND COLUMN_NAME = 'nsfp');
SET @sql = IF(@c = 0, 'ALTER TABLE `invoices` ADD COLUMN `nsfp` VARCHAR(191) NULL, ADD COLUMN `nsfpDate` DATETIME(3) NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sales_order_items' AND COLUMN_NAME = 'createdById');
SET @sql = IF(@c = 0, 'ALTER TABLE `sales_order_items` ADD COLUMN `createdById` VARCHAR(191) NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── manual_income: drop stray DB-level defaults schema.prisma doesn't declare ──
ALTER TABLE `manual_income`
  ALTER COLUMN `accountCode` DROP DEFAULT,
  ALTER COLUMN `accountName` DROP DEFAULT,
  ALTER COLUMN `updatedAt` DROP DEFAULT;

-- ── column removals ───────────────────────────────────────────────────
SET @c = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_orders' AND COLUMN_NAME = 'purchaseRequestId');
SET @sql = IF(@c > 0, 'ALTER TABLE `purchase_orders` DROP COLUMN `purchaseRequestId`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quotations' AND COLUMN_NAME = 'salesId');
SET @sql = IF(@c > 0, 'ALTER TABLE `quotations` DROP COLUMN `salesId`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_bills' AND COLUMN_NAME = 'purchaseRequestId');
SET @sql = IF(@c > 0, 'ALTER TABLE `vendor_bills` DROP COLUMN `purchaseRequestId`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_pricelist_items' AND COLUMN_NAME = 'hargaAwal');
SET @sql = IF(@c > 0, 'ALTER TABLE `vendor_pricelist_items` DROP COLUMN `hargaAwal`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── drop removed purchase-request feature tables ──────────────────────
DROP TABLE IF EXISTS `purchase_request_items`;
DROP TABLE IF EXISTS `purchase_requests`;

-- ── new unique index ───────────────────────────────────────────────────
SET @c = (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND INDEX_NAME = 'invoices_nsfp_key');
SET @sql = IF(@c = 0, 'ALTER TABLE `invoices` ADD UNIQUE INDEX `invoices_nsfp_key` (`nsfp`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── new FKs ────────────────────────────────────────────────────────────
SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'sales_orders' AND CONSTRAINT_NAME = 'sales_orders_warehouseId_fkey');
SET @sql = IF(@c = 0, 'ALTER TABLE `sales_orders` ADD CONSTRAINT `sales_orders_warehouseId_fkey` FOREIGN KEY (`warehouseId`) REFERENCES `warehouses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @c = (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'sales_order_items' AND CONSTRAINT_NAME = 'sales_order_items_createdById_fkey');
SET @sql = IF(@c = 0, 'ALTER TABLE `sales_order_items` ADD CONSTRAINT `sales_order_items_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
