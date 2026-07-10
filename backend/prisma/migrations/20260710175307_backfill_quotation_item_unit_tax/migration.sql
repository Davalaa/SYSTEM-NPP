-- Backfill: `unit`, `taxRate`, `taxAmount` di quotation_items sudah ada di
-- database live (dibuat di luar migration history) tapi tidak pernah
-- tercatat di migration manapun. Pakai guarded ADD COLUMN (cek
-- information_schema dulu) supaya aman dijalankan ulang di database live
-- yang kolomnya sudah ada, dan otomatis menambahkan di database baru/test
-- yang belum punya.

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quotation_items' AND COLUMN_NAME = 'unit');
SET @sql := IF(@col = 0, 'ALTER TABLE `quotation_items` ADD COLUMN `unit` VARCHAR(191) NOT NULL DEFAULT \'\';', 'SELECT 1;');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quotation_items' AND COLUMN_NAME = 'taxRate');
SET @sql := IF(@col = 0, 'ALTER TABLE `quotation_items` ADD COLUMN `taxRate` DECIMAL(5, 2) NOT NULL DEFAULT 0;', 'SELECT 1;');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quotation_items' AND COLUMN_NAME = 'taxAmount');
SET @sql := IF(@col = 0, 'ALTER TABLE `quotation_items` ADD COLUMN `taxAmount` DECIMAL(18, 2) NOT NULL DEFAULT 0;', 'SELECT 1;');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
