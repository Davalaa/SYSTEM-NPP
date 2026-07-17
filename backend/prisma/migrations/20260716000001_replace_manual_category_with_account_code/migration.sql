-- Migration: Replace category enum with accountCode/accountName in manual_expenses and manual_income
-- NOTE: manual_expenses columns (accountCode, accountName) already applied partially.
-- This migration creates manual_income with the new 8-digit GL account code system.

-- CreateTable manual_income (with accountCode/accountName, no category enum)
CREATE TABLE `manual_income` (
  `id`          VARCHAR(191)    NOT NULL,
  `date`        DATETIME(3)     NOT NULL,
  `description` VARCHAR(191)    NOT NULL,
  `accountCode` VARCHAR(191)    NOT NULL DEFAULT '70100000',
  `accountName` VARCHAR(191)    NOT NULL DEFAULT 'Jasa Giro',
  `amount`      DECIMAL(18, 2)  NOT NULL,
  `note`        TEXT            NULL,
  `createdById` VARCHAR(191)    NULL,
  `createdAt`   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`   DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `manual_income`
  ADD CONSTRAINT `manual_income_createdById_fkey`
    FOREIGN KEY (`createdById`) REFERENCES `users`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
