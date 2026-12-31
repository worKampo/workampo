-- ticket: #805
CREATE TABLE `core_unit` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`parent_id` text,
	`name` text,
	`kind` text NOT NULL,
	`path` text NOT NULL,
	`attributes` text DEFAULT '{}' NOT NULL,
	`is_active` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	`logo_key` text,
	`copied_at` text,
	`alt_key` text,
	`idempotency_key` text,
	`body_hash` text,
	`name_key` text,
	FOREIGN KEY (`parent_id`) REFERENCES `core_unit`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_unit__tenant_id` ON `core_unit` (`tenant_id`) WHERE "core_unit"."parent_id" IS NULL;--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_path` ON `core_unit` (`tenant_id`,`path`);--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_parent_id` ON `core_unit` (`tenant_id`,`parent_id`);--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_alt_key` ON `core_unit` (`tenant_id`,`alt_key`);--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_idempotency_key` ON `core_unit` (`tenant_id`,`idempotency_key`);--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_parent_id_name_key` ON `core_unit` (`tenant_id`,`parent_id`,`name_key`);