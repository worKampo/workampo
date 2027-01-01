-- ticket: #809
ALTER TABLE `core_company_config` ADD `country` text DEFAULT 'ES' NOT NULL;--> statement-breakpoint
ALTER TABLE `core_company_config` ADD `time_zone` text DEFAULT 'Europe/Madrid' NOT NULL;