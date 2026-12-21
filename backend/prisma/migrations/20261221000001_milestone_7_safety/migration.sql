CREATE TABLE `reports` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reporter_id` INTEGER NOT NULL,
    `target_user_id` INTEGER NOT NULL,
    `book_id` INTEGER NULL,
    `message_id` INTEGER NULL,
    `reason` VARCHAR(191) NOT NULL,
    `details` TEXT NULL,
    `status` ENUM('PENDING', 'REVIEWED', 'ACTIONED', 'DISMISSED') NOT NULL DEFAULT 'PENDING',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `reports_reporter_id_idx`(`reporter_id`),
    INDEX `reports_target_user_id_idx`(`target_user_id`),
    INDEX `reports_book_id_idx`(`book_id`),
    INDEX `reports_message_id_idx`(`message_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `reports`
    ADD CONSTRAINT `reports_reporter_id_fkey`
    FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `reports_target_user_id_fkey`
    FOREIGN KEY (`target_user_id`) REFERENCES `users`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
