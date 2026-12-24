CREATE TABLE `archived_users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `original_user_id` INTEGER NOT NULL,
    `archived_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `data` JSON NOT NULL,

    UNIQUE INDEX `archived_users_original_user_id_key`(`original_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
