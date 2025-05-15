-- CreateTable
CREATE TABLE `CustomListItem` (
    `id` VARCHAR(191) NOT NULL,
    `boughtAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `name` VARCHAR(191) NOT NULL,
    `details` VARCHAR(191) NULL,
    `quantity` DOUBLE NULL,
    `unit` VARCHAR(191) NULL,
    `groupId` VARCHAR(191) NOT NULL,
    `foodItemId` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CustomListItem` ADD CONSTRAINT `CustomListItem_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `Group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
