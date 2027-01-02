-- ticket: #849
CREATE TABLE `core_user_sign_in_attempt` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`method` text NOT NULL,
	`status` text NOT NULL,
	`browser` text,
	`os` text,
	`city` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `core_user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "core_user_sign_in_attempt_method" CHECK("core_user_sign_in_attempt"."method" IN ('code', 'google')),
	CONSTRAINT "core_user_sign_in_attempt_status" CHECK("core_user_sign_in_attempt"."status" IN ('pending', 'failed', 'entered'))
);
--> statement-breakpoint
CREATE INDEX `idx_core_user_sign_in_attempt__user_id_created_at` ON `core_user_sign_in_attempt` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_core_user_sign_in_attempt__created_at` ON `core_user_sign_in_attempt` (`created_at`);