-- Consolidate existing duplicates before introducing database-enforced uniqueness.
-- Categories with equivalent names under the database collation retain the smallest
-- category ID and that row's description. All assigned items are moved to it first.
-- Redundant likes/purchase markers retain the earliest createdAt, then smallest ID.
-- These are duplicate state markers, not separate quantities or delivery events.
CREATE TEMPORARY TABLE `_CategoryDuplicateMap` (
    `duplicateId` VARCHAR(191) NOT NULL,
    `retainedId` VARCHAR(191) NOT NULL,
    PRIMARY KEY (`duplicateId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `_CategoryDuplicateMap` (`duplicateId`, `retainedId`)
SELECT duplicate.`id`, MIN(retained.`id`)
FROM `Category` duplicate
JOIN `Category` retained
  ON retained.`groupId` = duplicate.`groupId`
 AND retained.`name` = duplicate.`name`
GROUP BY duplicate.`id`
HAVING duplicate.`id` <> MIN(retained.`id`);

UPDATE `FoodItem` item
JOIN `_CategoryDuplicateMap` mapping ON item.`categoryId` = mapping.`duplicateId`
SET item.`categoryId` = mapping.`retainedId`;

UPDATE `CustomListItem` item
JOIN `_CategoryDuplicateMap` mapping ON item.`categoryId` = mapping.`duplicateId`
SET item.`categoryId` = mapping.`retainedId`;

DELETE duplicate FROM `Category` duplicate
JOIN `_CategoryDuplicateMap` mapping ON duplicate.`id` = mapping.`duplicateId`;

DROP TEMPORARY TABLE `_CategoryDuplicateMap`;

DELETE duplicate FROM `LikedRecipe` duplicate
JOIN `LikedRecipe` retained
  ON duplicate.`userId` = retained.`userId`
 AND duplicate.`recipeId` = retained.`recipeId`
 AND (duplicate.`createdAt` > retained.`createdAt`
      OR (duplicate.`createdAt` = retained.`createdAt` AND duplicate.`id` > retained.`id`));

DELETE duplicate FROM `BoughtFoodItem` duplicate
JOIN `BoughtFoodItem` retained
  ON duplicate.`mealId` = retained.`mealId`
 AND duplicate.`recipeItemId` = retained.`recipeItemId`
 AND (duplicate.`createdAt` > retained.`createdAt`
      OR (duplicate.`createdAt` = retained.`createdAt` AND duplicate.`id` > retained.`id`));

ALTER TABLE `FoodItem` DROP FOREIGN KEY `FoodItem_categoryId_fkey`;
ALTER TABLE `CustomListItem` DROP FOREIGN KEY `CustomListItem_categoryId_fkey`;
ALTER TABLE `RecipeFoodItem` DROP FOREIGN KEY `RecipeFoodItem_foodItemId_fkey`;

ALTER TABLE `Group` ADD COLUMN `timeZone` VARCHAR(191) NOT NULL DEFAULT 'Europe/Berlin';
ALTER TABLE `Recipe` ADD COLUMN `archivedAt` DATETIME(3) NULL;
ALTER TABLE `User` ADD COLUMN `remindersEnabled` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `BoughtFoodItem` ADD COLUMN `quantity` DOUBLE NULL;

-- Historical quantities were not recorded. Backfill from the current recipe and
-- meal as the best available value; future purchases store the quantity at purchase.
UPDATE `BoughtFoodItem` bought
JOIN `RecipeFoodItem` ingredient ON bought.`recipeItemId` = ingredient.`id`
JOIN `Meal` meal ON bought.`mealId` = meal.`id`
SET bought.`quantity` = ingredient.`quantityPerServing` * meal.`servings`;

CREATE UNIQUE INDEX `Category_groupId_name_key` ON `Category`(`groupId`, `name`);
CREATE UNIQUE INDEX `LikedRecipe_userId_recipeId_key` ON `LikedRecipe`(`userId`, `recipeId`);
CREATE UNIQUE INDEX `BoughtFoodItem_mealId_recipeItemId_key` ON `BoughtFoodItem`(`mealId`, `recipeItemId`);
CREATE INDEX `BoughtFoodItem_groupId_createdAt_idx` ON `BoughtFoodItem`(`groupId`, `createdAt`);
CREATE INDEX `Recipe_groupId_archivedAt_idx` ON `Recipe`(`groupId`, `archivedAt`);
CREATE INDEX `Meal_datetime_idx` ON `Meal`(`datetime`);
CREATE INDEX `Meal_recipeId_datetime_idx` ON `Meal`(`recipeId`, `datetime`);
CREATE INDEX `CustomListItem_groupId_boughtAt_idx` ON `CustomListItem`(`groupId`, `boughtAt`);

ALTER TABLE `FoodItem` ADD CONSTRAINT `FoodItem_categoryId_fkey`
  FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `CustomListItem` ADD CONSTRAINT `CustomListItem_categoryId_fkey`
  FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `RecipeFoodItem` ADD CONSTRAINT `RecipeFoodItem_foodItemId_fkey`
  FOREIGN KEY (`foodItemId`) REFERENCES `FoodItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE `ReminderDelivery` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `groupId` VARCHAR(191) NOT NULL,
    `localDate` VARCHAR(10) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `attemptedAt` DATETIME(3) NULL,
    `sentAt` DATETIME(3) NULL,
    `error` TEXT NULL,
    `providerId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ReminderDelivery_userId_localDate_key`(`userId`, `localDate`),
    INDEX `ReminderDelivery_groupId_localDate_idx`(`groupId`, `localDate`),
    INDEX `ReminderDelivery_status_attemptedAt_idx`(`status`, `attemptedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ReminderDelivery` ADD CONSTRAINT `ReminderDelivery_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ReminderDelivery` ADD CONSTRAINT `ReminderDelivery_groupId_fkey`
  FOREIGN KEY (`groupId`) REFERENCES `Group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
