-- ticket: #455
ALTER TABLE `core_users` ADD `alt_key` text;--> statement-breakpoint
ALTER TABLE `core_users` ADD `avatar_key` text;--> statement-breakpoint
CREATE INDEX `idx_core_users__alt_key` ON `core_users` (`alt_key`);