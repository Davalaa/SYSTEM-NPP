-- CreateTable
CREATE TABLE `opening_balances` (
    `id` VARCHAR(191) NOT NULL,
    `asOfDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `cashAndBank` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `receivables` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `payables` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `note` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
