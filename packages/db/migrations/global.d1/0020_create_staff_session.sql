-- ticket: #335
CREATE TABLE `core_staff_session` (
	`id` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`revoked_at` text,
	FOREIGN KEY (`staff_id`) REFERENCES `core_staff`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_staff_session__token_hash` ON `core_staff_session` (`token_hash`);--> statement-breakpoint
CREATE INDEX `idx_core_staff_session__staff_id` ON `core_staff_session` (`staff_id`);