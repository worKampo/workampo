-- ticket: #805
CREATE TABLE `core_user_identity` (
	`provider` text NOT NULL,
	`subject` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`provider`, `subject`),
	FOREIGN KEY (`user_id`) REFERENCES `core_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "core_user_identity_provider" CHECK("core_user_identity"."provider" IN ('workos'))
);
--> statement-breakpoint
CREATE INDEX `idx_core_user_identity__user_id` ON `core_user_identity` (`user_id`);