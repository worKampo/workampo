-- ticket: #356
CREATE TABLE `core_view` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`member_id` text NOT NULL,
	`table_key` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`state` text NOT NULL,
	`idempotency_key` text NOT NULL,
	`body_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_view__tenant_id_member_id_table_key_name_key` ON `core_view` (`tenant_id`,`member_id`,`table_key`,`name_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_view__tenant_id_idempotency_key` ON `core_view` (`tenant_id`,`idempotency_key`);