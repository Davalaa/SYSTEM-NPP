-- Backfill: `manual_expenses` sudah ada di database live (dibuat di luar
-- migration history, bukan lewat migrate), tapi tidak pernah tercatat di
-- migration manapun. Migrasi berikutnya (20260705055258) mengasumsikan
-- tabel ini sudah ada (ALTER/MODIFY kolom category-nya). Pakai
-- CREATE TABLE IF NOT EXISTS supaya:
--   - di database live: no-op aman, tabel sudah ada persis begini.
--   - di database baru/test: tabel dibuat duluan sebelum dipakai migrasi berikutnya.
CREATE TABLE IF NOT EXISTS `manual_expenses` (
    `id` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `category` ENUM('FEE_MARKETING', 'BIAYA_OPERASIONAL', 'BIAYA_ADMINISTRASI', 'PPN', 'BIAYA_LAINNYA') NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `note` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

SET @fk_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'manual_expenses'
    AND CONSTRAINT_NAME = 'manual_expenses_createdById_fkey'
);

SET @add_fk_sql = IF(@fk_exists = 0,
  'ALTER TABLE `manual_expenses` ADD CONSTRAINT `manual_expenses_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;',
  'SELECT 1;'
);

PREPARE stmt FROM @add_fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
