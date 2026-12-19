-- ticket: #455
CREATE TABLE `core_dead_letters` (
	`id` text PRIMARY KEY NOT NULL,
	`queue` text NOT NULL,
	`body` text NOT NULL,
	`attempts` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_core_dead_letters__created_at` ON `core_dead_letters` (`created_at`);