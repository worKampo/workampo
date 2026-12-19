-- ticket: #455
ALTER TABLE `core_companies` ADD `alt_key` text;--> statement-breakpoint
ALTER TABLE `core_companies` ADD `logo_key` text;--> statement-breakpoint
CREATE INDEX `idx_core_companies__alt_key` ON `core_companies` (`alt_key`);