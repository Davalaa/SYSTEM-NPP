-- CreateTable
CREATE TABLE `vendor_pricelists` (
    `id` VARCHAR(191) NOT NULL,
    `vendorId` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `filePath` VARCHAR(191) NOT NULL,
    `fileType` VARCHAR(191) NOT NULL,
    `note` TEXT NULL,
    `uploadedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `uploadedById` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vendor_pricelist_items` (
    `id` VARCHAR(191) NOT NULL,
    `pricelistId` VARCHAR(191) NOT NULL,
    `productName` VARCHAR(191) NOT NULL,
    `komposisi` TEXT NULL,
    `kemasan` VARCHAR(191) NULL,
    `sediaan` VARCHAR(191) NULL,
    `hargaAwal` DECIMAL(18, 2) NULL,
    `hna` DECIMAL(18, 2) NULL,
    `hnaPpn` DECIMAL(18, 2) NULL,
    `het` DECIMAL(18, 2) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `vendor_pricelists` ADD CONSTRAINT `vendor_pricelists_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vendor_pricelists` ADD CONSTRAINT `vendor_pricelists_uploadedById_fkey` FOREIGN KEY (`uploadedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `vendor_pricelist_items` ADD CONSTRAINT `vendor_pricelist_items_pricelistId_fkey` FOREIGN KEY (`pricelistId`) REFERENCES `vendor_pricelists`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
