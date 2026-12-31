-- ticket: #805
CREATE TABLE `core_dead_letter` (
	`id` text PRIMARY KEY NOT NULL,
	`queue` text NOT NULL,
	`body` text NOT NULL,
	`attempts` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_core_dead_letter__created_at` ON `core_dead_letter` (`created_at`);