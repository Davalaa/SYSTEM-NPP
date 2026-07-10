-- AlterTable
ALTER TABLE `purchase_orders` MODIFY `status` ENUM('DRAFT', 'ORDERED', 'RECEIVED', 'PARTIALLY_RECEIVED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE `vendor_bill_items` ADD COLUMN `purchaseOrderItemId` VARCHAR(191) NULL;

-- AddForeignKey
ALTER TABLE `vendor_bill_items` ADD CONSTRAINT `vendor_bill_items_purchaseOrderItemId_fkey` FOREIGN KEY (`purchaseOrderItemId`) REFERENCES `purchase_order_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
