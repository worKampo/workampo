-- ticket: #805
CREATE TABLE `core_user` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text,
	`language` text,
	`alt_key` text,
	`avatar_key` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_user__email` ON `core_user` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_user__alt_key` ON `core_user` (`alt_key`);