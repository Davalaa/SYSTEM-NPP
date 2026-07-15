-- DropForeignKey
ALTER TABLE `oot_orders` DROP FOREIGN KEY `oot_orders_purchaseOrderId_fkey`;

-- AlterTable
ALTER TABLE `oot_orders` DROP COLUMN `purchaseOrderId`;
