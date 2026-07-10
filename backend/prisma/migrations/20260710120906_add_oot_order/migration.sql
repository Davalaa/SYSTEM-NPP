-- CreateTable
CREATE TABLE `oot_orders` (
    `id` VARCHAR(191) NOT NULL,
    `letterNo` VARCHAR(191) NOT NULL,
    `letterDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `vendorId` VARCHAR(191) NOT NULL,
    `note` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `oot_orders_letterNo_key`(`letterNo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `oot_order_items` (
    `id` VARCHAR(191) NOT NULL,
    `ootOrderId` VARCHAR(191) NOT NULL,
    `namaObat` VARCHAR(191) NOT NULL,
    `zatAktif` VARCHAR(191) NOT NULL,
    `bentukSediaan` VARCHAR(191) NOT NULL,
    `kekuatan` VARCHAR(191) NOT NULL,
    `jumlah` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `oot_orders` ADD CONSTRAINT `oot_orders_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `vendors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `oot_orders` ADD CONSTRAINT `oot_orders_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `oot_order_items` ADD CONSTRAINT `oot_order_items_ootOrderId_fkey` FOREIGN KEY (`ootOrderId`) REFERENCES `oot_orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
