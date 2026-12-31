-- ticket: #805
CREATE TABLE `core_member` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`user_id` text NOT NULL,
	`status` text NOT NULL,
	`name` text,
	`email` text NOT NULL,
	`avatar_key` text,
	`alt_key` text,
	`copied_at` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	CONSTRAINT "core_member_status" CHECK("core_member"."status" IN ('active', 'suspended', 'leaving'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_member__tenant_id_user_id` ON `core_member` (`tenant_id`,`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_member__tenant_id_alt_key` ON `core_member` (`tenant_id`,`alt_key`);--> statement-breakpoint
CREATE INDEX `idx_core_member__user_id` ON `core_member` (`user_id`);