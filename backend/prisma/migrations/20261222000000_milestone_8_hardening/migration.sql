-- Milestone 8: query-plan indexes for common nearby, match, and wishlist reads.
CREATE INDEX `books_status_user_id_genre_idx`
    ON `books`(`status`, `user_id`, `genre`);

CREATE INDEX `wishlist_items_user_id_title_author_genre_idx`
    ON `wishlist_items`(`user_id`, `title`, `author`, `genre`);
