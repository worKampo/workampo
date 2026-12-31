-- ticket: #805
CREATE TABLE `core_user_session` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`revoked_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `core_user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_user_session__token_hash` ON `core_user_session` (`token_hash`);--> statement-breakpoint
CREATE INDEX `idx_core_user_session__user_id` ON `core_user_session` (`user_id`);