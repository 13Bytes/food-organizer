-- Tracks only new, signature-verified Blob upload callbacks. Existing public files
-- are deliberately not inferred or imported without verified household ownership.
CREATE TABLE `UploadedImage` (
    `id` VARCHAR(191) NOT NULL,
    `url` VARCHAR(768) COLLATE utf8mb4_bin NOT NULL,
    `groupId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `UploadedImage_url_key`(`url`),
    INDEX `UploadedImage_groupId_createdAt_idx`(`groupId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `UploadedImage` ADD CONSTRAINT `UploadedImage_groupId_fkey`
  FOREIGN KEY (`groupId`) REFERENCES `Group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
