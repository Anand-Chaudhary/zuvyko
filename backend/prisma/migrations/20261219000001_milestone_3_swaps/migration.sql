CREATE TABLE `swap_requests` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requester_id` INTEGER NOT NULL,
    `owner_id` INTEGER NOT NULL,
    `requested_book_id` INTEGER NOT NULL,
    `offered_book_id` INTEGER NULL,
    `message` TEXT NULL,
    `status` ENUM('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `expires_at` DATETIME(3) NOT NULL,
    `requester_done_at` DATETIME(3) NULL,
    `owner_done_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `swap_requests_requester_id_idx`(`requester_id`),
    INDEX `swap_requests_owner_id_idx`(`owner_id`),
    INDEX `swap_requests_requested_book_id_idx`(`requested_book_id`),
    INDEX `swap_requests_requester_id_requested_book_id_status_idx`(`requester_id`, `requested_book_id`, `status`),
    INDEX `swap_requests_status_expires_at_idx`(`status`, `expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `swap_requests`
    ADD CONSTRAINT `swap_requests_requester_id_fkey`
    FOREIGN KEY (`requester_id`) REFERENCES `users`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `swap_requests_owner_id_fkey`
    FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `swap_requests_requested_book_id_fkey`
    FOREIGN KEY (`requested_book_id`) REFERENCES `books`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `swap_requests_offered_book_id_fkey`
    FOREIGN KEY (`offered_book_id`) REFERENCES `books`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
