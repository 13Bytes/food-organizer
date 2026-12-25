CREATE UNIQUE INDEX `ReminderDelivery_userId_groupId_localDate_key` ON `ReminderDelivery`(`userId`, `groupId`, `localDate`);
-- DropIndex
DROP INDEX `ReminderDelivery_userId_localDate_key` ON `ReminderDelivery`;

-- AlterTable
ALTER TABLE `Recipe` ADD COLUMN `legacySharerId` VARCHAR(191) NULL,
    ADD COLUMN `createdById` VARCHAR(191) NULL,
    ADD COLUMN `isSnapshot` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `snapshotLines` LONGTEXT NULL,
    ADD COLUMN `sourceRecipeId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `Meal` ADD COLUMN `groupId` VARCHAR(191) NULL,
    ADD COLUMN `requestId` VARCHAR(191) NULL;

UPDATE Meal m JOIN Recipe r ON r.id=m.recipeId SET m.groupId=r.groupId;
ALTER TABLE Meal MODIFY groupId VARCHAR(191) NOT NULL;

ALTER TABLE `CustomListItem` ADD COLUMN `mealId` VARCHAR(191) NULL,
    ADD COLUMN `quantityPerServing` DOUBLE NULL;

-- CreateTable
CREATE TABLE `GroupMembership` (
    `userId` VARCHAR(191) NOT NULL,
    `groupId` VARCHAR(191) NOT NULL,
    `joinedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `remindersEnabled` BOOLEAN NOT NULL DEFAULT false,

    INDEX `GroupMembership_groupId_userId_idx`(`groupId`, `userId`),
    PRIMARY KEY (`userId`, `groupId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO GroupMembership (userId,groupId,remindersEnabled)
SELECT id,groupId,remindersEnabled FROM `User` WHERE groupId IS NOT NULL;

CREATE TABLE `RecipeShare` (
    `recipeId` VARCHAR(191) NOT NULL,
    `recipientGroupId` VARCHAR(191) NOT NULL,
    `grantedById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `RecipeShare_recipientGroupId_recipeId_idx`(`recipientGroupId`, `recipeId`),
    PRIMARY KEY (`recipeId`, `recipientGroupId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_RecipeToUploadedImage` (
    `A` VARCHAR(191) NOT NULL,
    `B` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `_RecipeToUploadedImage_AB_unique`(`A`, `B`),
    INDEX `_RecipeToUploadedImage_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Meal_groupId_datetime_idx` ON `Meal`(`groupId`, `datetime`);

-- CreateIndex
CREATE UNIQUE INDEX `Meal_groupId_requestId_key` ON `Meal`(`groupId`, `requestId`);

-- CreateIndex


-- AddForeignKey
ALTER TABLE `GroupMembership` ADD CONSTRAINT `GroupMembership_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GroupMembership` ADD CONSTRAINT `GroupMembership_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `Group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RecipeShare` ADD CONSTRAINT `RecipeShare_recipeId_fkey` FOREIGN KEY (`recipeId`) REFERENCES `Recipe`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RecipeShare` ADD CONSTRAINT `RecipeShare_recipientGroupId_fkey` FOREIGN KEY (`recipientGroupId`) REFERENCES `Group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RecipeShare` ADD CONSTRAINT `RecipeShare_grantedById_fkey` FOREIGN KEY (`grantedById`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Recipe` ADD CONSTRAINT `Recipe_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Meal` ADD CONSTRAINT `Meal_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `Group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomListItem` ADD CONSTRAINT `CustomListItem_mealId_fkey` FOREIGN KEY (`mealId`) REFERENCES `Meal`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_RecipeToUploadedImage` ADD CONSTRAINT `_RecipeToUploadedImage_A_fkey` FOREIGN KEY (`A`) REFERENCES `Recipe`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_RecipeToUploadedImage` ADD CONSTRAINT `_RecipeToUploadedImage_B_fkey` FOREIGN KEY (`B`) REFERENCES `UploadedImage`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
