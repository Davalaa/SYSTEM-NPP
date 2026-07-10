-- AlterTable
ALTER TABLE `users` ADD COLUMN `lastLoginAt` DATETIME(3) NULL;
ALTER TABLE `users` ADD COLUMN `lastActiveAt` DATETIME(3) NULL;
