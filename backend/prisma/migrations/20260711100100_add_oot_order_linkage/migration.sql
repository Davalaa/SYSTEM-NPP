-- AlterTable
ALTER TABLE `oot_order_items`
  ADD COLUMN `productId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `oot_orders`
  ADD COLUMN `purchaseOrderId` VARCHAR(191) NULL;

-- AddForeignKey
ALTER TABLE `oot_order_items` ADD CONSTRAINT `oot_order_items_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `oot_orders` ADD CONSTRAINT `oot_orders_purchaseOrderId_fkey` FOREIGN KEY (`purchaseOrderId`) REFERENCES `purchase_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE `incoming_oot_letters` (
    `id` VARCHAR(191) NOT NULL,
    `letterNo` VARCHAR(191) NOT NULL,
    `letterDate` DATETIME(3) NOT NULL,
    `docTitle` VARCHAR(191) NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `salesOrderId` VARCHAR(191) NULL,
    `attachmentUrl` VARCHAR(191) NULL,
    `note` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `incoming_oot_letters_customerId_idx`(`customerId`),
    INDEX `incoming_oot_letters_salesOrderId_idx`(`salesOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `incoming_oot_letters` ADD CONSTRAINT `incoming_oot_letters_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `incoming_oot_letters` ADD CONSTRAINT `incoming_oot_letters_salesOrderId_fkey` FOREIGN KEY (`salesOrderId`) REFERENCES `sales_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `incoming_oot_letters` ADD CONSTRAINT `incoming_oot_letters_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
