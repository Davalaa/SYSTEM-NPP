-- AlterTable
ALTER TABLE `product_categories`
  ADD COLUMN `type` ENUM('STANDARD', 'LINEN') NOT NULL DEFAULT 'STANDARD';
