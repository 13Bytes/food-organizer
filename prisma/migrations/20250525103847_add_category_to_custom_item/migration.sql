/*
  Warnings:

  - You are about to drop the column `category` on the `CustomListItem` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `CustomListItem` DROP COLUMN `category`,
    ADD COLUMN `categoryId` VARCHAR(191) NULL;

-- AddForeignKey
ALTER TABLE `CustomListItem` ADD CONSTRAINT `CustomListItem_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
