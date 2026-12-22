ALTER TABLE `messages`
    ADD COLUMN `reply_to_id` INTEGER NULL,
    ADD COLUMN `edited_at` DATETIME(3) NULL,
    ADD COLUMN `deleted_at` DATETIME(3) NULL,
    ADD INDEX `messages_reply_to_id_idx`(`reply_to_id`);

ALTER TABLE `messages`
    ADD CONSTRAINT `messages_reply_to_id_fkey`
    FOREIGN KEY (`reply_to_id`) REFERENCES `messages`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
