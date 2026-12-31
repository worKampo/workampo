-- ticket: #805
CREATE TABLE `core_company` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`shard_id` text NOT NULL,
	`status` text NOT NULL,
	`alt_key` text,
	`logo_key` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	FOREIGN KEY (`shard_id`) REFERENCES `core_shard`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "core_company_status" CHECK("core_company"."status" IN ('active', 'trialing', 'deleting'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_company__slug` ON `core_company` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_core_company__shard_id` ON `core_company` (`shard_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_company__alt_key` ON `core_company` (`alt_key`);