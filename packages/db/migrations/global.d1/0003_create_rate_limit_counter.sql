-- ticket: #805
CREATE TABLE `core_rate_limit_counter` (
	`key` text NOT NULL,
	`window_started_at` text NOT NULL,
	`count` integer NOT NULL,
	`expires_at` text NOT NULL,
	PRIMARY KEY(`key`, `window_started_at`)
);
--> statement-breakpoint
CREATE INDEX `idx_core_rate_limit_counter__expires_at` ON `core_rate_limit_counter` (`expires_at`);