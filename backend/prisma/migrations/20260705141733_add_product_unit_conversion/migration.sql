-- AlterTable
ALTER TABLE `invoice_items` ADD COLUMN `baseQuantity` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `purchase_order_items` ADD COLUMN `baseQuantity` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `unit` VARCHAR(191) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `sales_order_items` ADD COLUMN `baseQuantity` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `vendor_bill_items` ADD COLUMN `baseQuantity` INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `product_unit_conversions` (
    `id` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `unitName` VARCHAR(191) NOT NULL,
    `conversionFactor` DECIMAL(18, 4) NOT NULL,
    `isBase` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `product_unit_conversions_productId_unitName_key`(`productId`, `unitName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `product_unit_conversions` ADD CONSTRAINT `product_unit_conversions_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
